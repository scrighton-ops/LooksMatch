// Supabase Edge Function (Deno)
// Downloads user's primary photo, runs Google Cloud Vision FACE_DETECTION,
// derives lookmaxxing scores from facial landmarks, writes back to profiles.
//
// Deploy:  supabase functions deploy analyze-face
// Secrets: supabase secrets set GOOGLE_VISION_KEY=your-api-key

import { createClient } from "jsr:@supabase/supabase-js@2";

const VISION_KEY = Deno.env.get("GOOGLE_VISION_KEY")!;
const VISION_URL = `https://vision.googleapis.com/v1/images:annotate?key=${VISION_KEY}`;

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

type Point = { x: number; y: number };
type Landmark = { type: string; position: Point & { z: number } };

function lm(landmarks: Landmark[], type: string): Point | null {
  return landmarks.find((l) => l.type === type)?.position ?? null;
}

function dist(a: Point, b: Point) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function clamp(v: number, lo = 0, hi = 100) {
  return Math.round(Math.max(lo, Math.min(hi, v)));
}

// Symmetry: compare how evenly paired landmarks sit either side of the midline.
function symmetryScore(landmarks: Landmark[], faceW: number): number {
  const midline = lm(landmarks, "NOSE_BOTTOM_CENTER") ?? lm(landmarks, "NOSE_TIP");
  if (!midline || faceW === 0) return 50;

  const pairs: [string, string][] = [
    ["LEFT_EYE_PUPIL",    "RIGHT_EYE_PUPIL"],
    ["LEFT_EYE_LEFT_CORNER", "RIGHT_EYE_RIGHT_CORNER"],
    ["MOUTH_LEFT",        "MOUTH_RIGHT"],
    ["CHIN_LEFT_GONION",  "CHIN_RIGHT_GONION"],
    ["LEFT_EAR_TRAGION",  "RIGHT_EAR_TRAGION"],
  ];

  let total = 0, count = 0;
  for (const [lt, rt] of pairs) {
    const l = lm(landmarks, lt);
    const r = lm(landmarks, rt);
    if (!l || !r) continue;
    const asymmetry = Math.abs(Math.abs(l.x - midline.x) - Math.abs(r.x - midline.x)) / faceW;
    total += asymmetry;
    count++;
  }
  if (count === 0) return 50;
  // 0 asymmetry → 100, ~10% asymmetry → 50, >20% → 0
  return clamp((1 - (total / count) * 10) * 100);
}

// Canthal tilt: outer eye corner higher than inner = positive (desirable).
// In image coords y increases downward, so outer.y < inner.y = positive tilt.
function canthalScore(landmarks: Landmark[], faceH: number): number {
  const leftOuter  = lm(landmarks, "LEFT_EYE_LEFT_CORNER");
  const leftInner  = lm(landmarks, "LEFT_EYE_RIGHT_CORNER");
  const rightOuter = lm(landmarks, "RIGHT_EYE_RIGHT_CORNER");
  const rightInner = lm(landmarks, "RIGHT_EYE_LEFT_CORNER");

  if (!leftOuter || !leftInner || !rightOuter || !rightInner || faceH === 0) return 50;

  const leftTilt  = (leftInner.y  - leftOuter.y)  / faceH;
  const rightTilt = (rightInner.y - rightOuter.y) / faceH;
  const avg = (leftTilt + rightTilt) / 2;

  // Map: 0 tilt → 50, strongly positive → up to 100, negative → toward 0
  return clamp(50 + avg * 500);
}

// Jawline: jaw width relative to face width, and chin definition.
function jawlineScore(landmarks: Landmark[], faceW: number): number {
  const leftGonion  = lm(landmarks, "CHIN_LEFT_GONION");
  const rightGonion = lm(landmarks, "CHIN_RIGHT_GONION");
  const gnathion    = lm(landmarks, "CHIN_GNATHION");
  const leftEar     = lm(landmarks, "LEFT_EAR_TRAGION");
  const rightEar    = lm(landmarks, "RIGHT_EAR_TRAGION");

  if (!leftGonion || !rightGonion || !gnathion || faceW === 0) return 50;

  const jawW = dist(leftGonion, rightGonion);
  const jawRatio = jawW / faceW; // ~0.7 typical, wider = more defined

  // Chin definition: how far gnathion projects below the gonion midpoint
  const gonionMidY = (leftGonion.y + rightGonion.y) / 2;
  const chinProjection = (gnathion.y - gonionMidY) / faceW;

  // Ear width for normalization if available
  const earW = leftEar && rightEar ? dist(leftEar, rightEar) : faceW;
  const relJaw = jawW / earW;

  const score = (jawRatio * 40) + (relJaw * 40) + (chinProjection * 20);
  return clamp(score * 60);
}

// Skin clarity: derived from detection confidence & image quality signals.
function skinScore(face: any): number {
  const confidence = (face.detectionConfidence ?? 0.5) * 100;
  const likelihoodPenalty: Record<string, number> = {
    VERY_LIKELY: 25, LIKELY: 15, POSSIBLE: 8, UNLIKELY: 2, VERY_UNLIKELY: 0,
  };
  const blurPenalty = likelihoodPenalty[face.blurredLikelihood]   ?? 0;
  const expPenalty  = likelihoodPenalty[face.underExposedLikelihood] ?? 0;
  return clamp(confidence - blurPenalty - expPenalty);
}

Deno.serve(async (req) => {
  try {
    const { user_id } = await req.json() as { user_id: string };
    if (!user_id) return new Response("user_id required", { status: 400 });

    // 1. Get primary photo path.
    const { data: photo, error: photoErr } = await admin
      .from("photos")
      .select("storage_path")
      .eq("user_id", user_id)
      .eq("is_primary", true)
      .maybeSingle();

    if (photoErr || !photo) {
      return new Response("No primary photo found", { status: 404 });
    }

    // 2. Download from storage.
    const { data: file, error: dlErr } = await admin.storage
      .from("photos")
      .download(photo.storage_path);
    if (dlErr || !file) throw dlErr ?? new Error("download failed");

    // 3. Convert to base64 (chunked to avoid call-stack limits on large images).
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    const base64 = btoa(binary);

    // 4. Call Google Cloud Vision.
    const visionRes = await fetch(VISION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [{
          image: { content: base64 },
          features: [{ type: "FACE_DETECTION", maxResults: 1 }],
        }],
      }),
    });
    const visionData = await visionRes.json();

    // Surface Vision API errors explicitly
    if (visionData.error) {
      console.error("Vision API error:", JSON.stringify(visionData.error));
      return new Response(JSON.stringify({ error: "Vision API error", detail: visionData.error }), { status: 502 });
    }
    if (visionData.responses?.[0]?.error) {
      console.error("Vision response error:", JSON.stringify(visionData.responses[0].error));
      return new Response(JSON.stringify({ error: "Vision API error", detail: visionData.responses[0].error }), { status: 502 });
    }

    const face = visionData.responses?.[0]?.faceAnnotations?.[0];

    if (!face) {
      console.error("No face in response:", JSON.stringify(visionData.responses?.[0]));
      return new Response(JSON.stringify({ error: "No face detected" }), { status: 422 });
    }

    // 5. Derive face dimensions from bounding box.
    const box = face.fdBoundingPoly?.vertices ?? face.boundingPoly?.vertices ?? [];
    const xs = box.map((v: any) => v.x ?? 0);
    const ys = box.map((v: any) => v.y ?? 0);
    const faceW = Math.max(...xs) - Math.min(...xs) || 100;
    const faceH = Math.max(...ys) - Math.min(...ys) || 100;

    const landmarks: Landmark[] = face.landmarks ?? [];

    // 6. Compute scores.
    const scores = {
      symmetry:     symmetryScore(landmarks, faceW),
      canthal_tilt: canthalScore(landmarks, faceH),
      jawline:      jawlineScore(landmarks, faceW),
      skin_clarity: skinScore(face),
    };

    // 7. Persist to profiles.
    const { error: updateErr } = await admin
      .from("profiles")
      .update({ looksmax_scores: scores, looksmax_analyzed_at: new Date().toISOString() })
      .eq("id", user_id);
    if (updateErr) throw updateErr;

    return Response.json({ scores });
  } catch (e) {
    console.error(e);
    return new Response("Internal error", { status: 500 });
  }
});
