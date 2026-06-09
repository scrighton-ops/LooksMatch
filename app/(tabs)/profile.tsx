import { useEffect, useState } from "react";
import { View, Text, Pressable, Alert, ActivityIndicator, Image } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "../../lib/auth";
import { supabase } from "../../lib/supabase";

type Scores = {
  symmetry: number;
  canthal_tilt: number;
  jawline: number;
  skin_clarity: number;
};

const STAT_LABELS: { key: keyof Scores; label: string }[] = [
  { key: "symmetry",     label: "Symmetry" },
  { key: "jawline",      label: "Jawline" },
  { key: "canthal_tilt", label: "Canthal Tilt" },
  { key: "skin_clarity", label: "Skin Clarity" },
];

export default function Profile() {
  const { session, signOut } = useAuth();
  const [scores, setScores] = useState<Scores | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const initials = session?.user.email?.slice(0, 2).toUpperCase() ?? "??";

  useEffect(() => {
    if (!session?.user.id) return;
    supabase
      .from("profiles")
      .select("looksmax_scores")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.looksmax_scores) setScores(data.looksmax_scores as Scores);
      });
    // Load existing primary photo
    supabase
      .from("photos")
      .select("storage_path")
      .eq("user_id", session.user.id)
      .eq("is_primary", true)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!data?.storage_path) return;
        const { data: signed } = await supabase.storage
          .from("photos")
          .createSignedUrl(data.storage_path, 60 * 30);
        if (signed?.signedUrl) setPhotoUrl(signed.signedUrl);
      });
  }, [session?.user.id]);

  async function uploadPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled || !session?.user.id) return;

    setUploading(true);
    try {
      const uri = res.assets[0].uri;
      const ext = uri.split(".").pop() ?? "jpg";
      const path = `${session.user.id}/${Date.now()}.${ext}`;
      const arrayBuffer = await (await fetch(uri)).arrayBuffer();

      const { error: upErr } = await supabase.storage
        .from("photos")
        .upload(path, arrayBuffer, { contentType: `image/${ext}`, upsert: false });
      if (upErr) throw upErr;

      // Remove existing primary photo row then insert fresh
      await supabase.from("photos")
        .delete()
        .eq("user_id", session.user.id)
        .eq("is_primary", true);

      const { error: insertErr } = await supabase.from("photos").insert({
        user_id: session.user.id,
        storage_path: path,
        is_primary: true,
        position: 0,
        moderation_status: "approved",
      });
      if (insertErr) throw insertErr;

      setPhotoUrl(uri);
      Alert.alert("Photo uploaded", "Now tap Analyse My Face.");
    } catch (e: any) {
      Alert.alert("Upload failed", e.message ?? String(e));
    } finally {
      setUploading(false);
    }
  }

  async function analyze() {
    if (!session?.user.id) return;
    setAnalyzing(true);
    try {
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timed out — try again")), 30_000)
      );
      const invoke = supabase.functions.invoke("analyze-face", {
        body: { user_id: session.user.id },
      });
      const { data, error } = await Promise.race([invoke, timeout]);
      if (error) throw error;
      if (data?.scores) setScores(data.scores);
      else Alert.alert("No face detected", "Make sure your primary photo shows a clear face.");
    } catch (e: any) {
      Alert.alert("Analysis failed", e.message ?? String(e));
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <View className="flex-1 bg-background px-5 pt-14">
      <Text className="text-3xl font-bold text-on-surface mb-8">Profile</Text>

      {/* User card */}
      <View className="items-center py-6 mb-6 rounded-2xl"
        style={{ backgroundColor: "#141414", borderWidth: 1, borderColor: "#1f1f1f" }}>
        <Pressable onPress={uploadPhoto} className="mb-3 active:opacity-70">
          <View className="w-20 h-20 rounded-full bg-surface-container items-center justify-center"
            style={{ borderWidth: 1, borderColor: "#4d4637", overflow: "hidden" }}>
            {photoUrl
              ? <Image source={{ uri: photoUrl }} style={{ width: 80, height: 80 }} />
              : <Text className="text-primary-container text-2xl font-bold">{initials}</Text>
            }
          </View>
          {uploading
            ? <ActivityIndicator color="#c9a84c" style={{ position: "absolute", alignSelf: "center", top: 28 }} />
            : <Text className="text-primary-container text-xs text-center mt-1 uppercase tracking-widest">
                {photoUrl ? "Change" : "Add Photo"}
              </Text>
          }
        </Pressable>
        <Text className="text-on-secondary-container text-sm">{session?.user.email}</Text>
        <View className="flex-row items-center gap-x-2 mt-3 px-4 py-1.5 rounded-full bg-surface-container-high">
          <View className="w-2 h-2 rounded-full bg-primary-container" />
          <Text className="text-on-surface text-xs font-semibold uppercase tracking-widest">Member</Text>
        </View>
      </View>

      {/* Stats grid */}
      <View className="flex-row flex-wrap gap-3 mb-4">
        {STAT_LABELS.map(({ key, label }) => (
          <View key={key} className="flex-1 min-w-[44%] items-center py-4 rounded-2xl"
            style={{ backgroundColor: "#141414", borderWidth: 1, borderColor: "#1f1f1f" }}>
            <Text className="text-on-secondary-container text-xs uppercase tracking-widest mb-1">{label}</Text>
            <Text className="text-primary-container text-3xl font-bold">
              {scores ? scores[key] : "—"}
            </Text>
          </View>
        ))}
      </View>

      {/* Analyze button */}
      <Pressable
        className="rounded-full py-4 items-center mb-4 active:opacity-70"
        style={{ backgroundColor: "#c9a84c", shadowColor: "#c9a84c", shadowOpacity: 0.15, shadowRadius: 20, shadowOffset: { width: 0, height: 0 } }}
        onPress={analyze}
        disabled={analyzing}
      >
        {analyzing
          ? <ActivityIndicator color="#000" />
          : <Text className="text-black font-semibold uppercase tracking-widest text-sm">Analyse My Face</Text>
        }
      </Pressable>

      <Pressable
        className="rounded-full py-4 items-center active:opacity-70"
        style={{ borderWidth: 1.5, borderColor: "#ffb4ab" }}
        onPress={signOut}
      >
        <Text style={{ color: "#ffb4ab" }} className="font-semibold uppercase tracking-widest text-sm">Sign Out</Text>
      </Pressable>
    </View>
  );
}
