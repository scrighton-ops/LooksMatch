import { supabase } from "./supabase";

export type Candidate = {
  id: string;
  display_name: string;
  bio: string | null;
  age: number;
  score: number | null;
  primary_photo: string | null;     // storage path
  photo_url?: string | null;        // signed URL, filled client-side
};

const PHOTO_BUCKET = "photos";

// Pull a batch of score-banded candidates via the RPC, then sign their photo URLs.
export async function fetchCandidates(limit = 20): Promise<Candidate[]> {
  const { data, error } = await supabase.rpc("get_candidates", { p_limit: limit });
  if (error) throw error;
  const candidates = (data ?? []) as Candidate[];

  await Promise.all(
    candidates.map(async (c) => {
      if (!c.primary_photo) return;
      const { data: signed } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(c.primary_photo, 60 * 30);
      c.photo_url = signed?.signedUrl ?? null;
    })
  );
  return candidates;
}

// Record a swipe. A DB trigger creates a match row if it's a mutual 'like'.
export async function recordSwipe(swipeeId: string, direction: "like" | "pass") {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const { error } = await supabase
    .from("swipes")
    .insert({ swiper_id: user.id, swipee_id: swipeeId, direction });
  if (error && error.code !== "23505") throw error; // ignore duplicate swipe
}

export async function fetchMatches() {
  const { data, error } = await supabase
    .from("matches")
    .select("id, user_a, user_b, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchMessages(matchId: string) {
  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("match_id", matchId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function sendMessage(matchId: string, body: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  const { error } = await supabase
    .from("messages")
    .insert({ match_id: matchId, sender_id: user.id, body });
  if (error) throw error;
}

// Realtime channel for a single conversation.
export function subscribeToMessages(matchId: string, onInsert: (row: any) => void) {
  return supabase
    .channel(`messages:${matchId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${matchId}` },
      (payload) => onInsert(payload.new)
    )
    .subscribe();
}
