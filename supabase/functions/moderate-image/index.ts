// Supabase Edge Function (Deno). Called after each photo upload.
// Downloads the image, runs it through Sightengine, and updates the photo row.
// If approved, marks the owner's onboarding as complete.
//
// Deploy:  supabase functions deploy moderate-image
// Secrets: supabase secrets set SIGHTENGINE_USER=... SIGHTENGINE_SECRET=...
import { createClient } from "jsr:@supabase/supabase-js@2";

const SIGHTENGINE_USER = Deno.env.get("SIGHTENGINE_USER")!;
const SIGHTENGINE_SECRET = Deno.env.get("SIGHTENGINE_SECRET")!;

// Service-role client: this function runs server-side and bypasses RLS.
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

type Body = { photo_id: string; storage_path: string };

Deno.serve(async (req) => {
  try {
    const { photo_id, storage_path } = (await req.json()) as Body;
    if (!photo_id || !storage_path) {
      return new Response("Bad request", { status: 400 });
    }

    // 1. Pull the uploaded image out of the private bucket.
    const { data: file, error: dlErr } = await admin.storage
      .from("photos")
      .download(storage_path);
    if (dlErr || !file) throw dlErr ?? new Error("download failed");

    // 2. Send it to Sightengine (nudity + offensive + face checks).
    const form = new FormData();
    form.append("media", file, "upload.jpg");
    form.append("models", "nudity-2.1,offensive,faces");
    form.append("api_user", SIGHTENGINE_USER);
    form.append("api_secret", SIGHTENGINE_SECRET);

    const sgRes = await fetch("https://api.sightengine.com/1.0/check.json", {
      method: "POST",
      body: form
    });
    const result = await sgRes.json();

    // 3. Decide. Tune these thresholds for your policy.
    const nudity = result?.nudity ?? {};
    const explicit = (nudity.sexual_activity ?? 0) > 0.5 ||
                     (nudity.sexual_display ?? 0) > 0.5 ||
                     (nudity.erotica ?? 0) > 0.6;
    const offensive = (result?.offensive?.prob ?? 0) > 0.5;
    const hasFace = Array.isArray(result?.faces) && result.faces.length > 0;

    const approved = !explicit && !offensive && hasFace;
    const status = approved ? "approved" : "rejected";

    // 4. Persist the decision.
    await admin
      .from("photos")
      .update({ moderation_status: status, moderation_scores: result })
      .eq("id", photo_id);

    // 5. First approved photo unlocks the app for that user.
    if (approved) {
      const { data: photo } = await admin
        .from("photos").select("user_id").eq("id", photo_id).single();
      if (photo) {
        await admin
          .from("profiles")
          .update({ onboarding_complete: true })
          .eq("id", photo.user_id);
      }
    }

    return Response.json({ status });
  } catch (e) {
    console.error(e);
    return new Response("Internal error", { status: 500 });
  }
});
