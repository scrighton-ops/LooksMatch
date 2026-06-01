# LooksMatch

MVP scaffold for a score-banded dating app: users get an internal attractiveness/compatibility
**score**, and the discovery feed surfaces candidates whose score sits within a band of their own.
Built on **Expo (React Native) + Supabase**.

> **Working name** — rename the `slug`, `scheme`, and bundle IDs in `app.config.ts` before shipping.

---

## Stack

| Layer | Choice |
|---|---|
| App | React Native + Expo (managed), Expo Router, NativeWind |
| Swipe deck | `rn-swiper-list` (Reanimated-based — no hand-rolled gesture math) |
| Backend / DB / Auth / Storage / Realtime / Functions | Supabase |
| Chat | Supabase Realtime (`postgres_changes`) |
| Photos | `expo-image-picker` (capture) + `expo-image` (display) + private Storage bucket |
| Moderation | Sightengine, called from the `moderate-image` Edge Function on every upload |
| Push | Expo Notifications |
| Payments (later) | RevenueCat |

---

## Architecture at a glance

```
┌─────────────────────────── Expo app ───────────────────────────┐
│  (auth)        sign-in / sign-up                                │
│  (onboarding)  profile (18+ gate) → photos (upload)             │
│  (tabs)        deck · matches · chat/[matchId] · profile        │
│                                                                 │
│  lib/  supabase client · auth provider · queries · push         │
└───────────────┬─────────────────────────────────────┬──────────┘
                │ supabase-js (RLS-scoped)             │ invoke()
                ▼                                       ▼
┌──────────── Supabase ───────────┐        ┌──── Edge Function ────┐
│ Postgres  profiles, photos,     │        │ moderate-image        │
│           swipes, matches,      │  ◄──── │  → Sightengine        │
│           messages, push_tokens │        │  → updates photo row  │
│ Auth      email/password        │        │  → unlocks onboarding │
│ Storage   private "photos"      │        └───────────────────────┘
│ Realtime  messages stream       │
│ RPC       get_candidates()      │  ← score-banded matching lives here
│ Trigger   mutual like → match   │
└─────────────────────────────────┘
```

### Core matching logic
`get_candidates(p_limit)` (in `0001_init.sql`) returns profiles that:
- aren't you and aren't already swiped,
- match each other's gender preferences,
- sit within **±1.5** of your `score` (tune the band),
ordered by score proximity then random. Swapping in a smarter score model later means
only touching that one function — the app just consumes the feed.

### Match creation
A `like` insert fires `handle_new_swipe()`. If the other person already liked you, it writes a
canonical `matches` row (`user_a < user_b`). No client-side match logic, no race conditions.

---

## Data model

- **profiles** — `id` (= `auth.users.id`), display_name, bio, birthdate (DB-enforced 18+), gender,
  interested_in[], `score`, onboarding_complete.
- **photos** — storage_path, is_primary, `moderation_status` (pending/approved/rejected), scores jsonb.
- **swipes** — swiper → swipee, like/pass, unique per pair.
- **matches** — canonical pair, created by trigger.
- **messages** — match_id, sender_id, body; streamed via Realtime.
- **push_tokens** — Expo push tokens per device.

RLS is on for every table (policies in the migration). Photos of others are only readable once
`approved`; the bucket is private and served via short-lived signed URLs.

---

## Getting started

### 1. Install
```bash
bun install
# align native module versions to your installed Expo SDK:
npx expo install --fix
```

### 2. Supabase
```bash
# one-time
npm i -g supabase
supabase init        # if not already linked
supabase start       # local stack, or use a hosted project

# apply schema (local)
supabase db reset
# ...or against a linked project
supabase db push

# moderation secrets + deploy
supabase secrets set SIGHTENGINE_USER=xxx SIGHTENGINE_SECRET=yyy
supabase functions deploy moderate-image
```

### 3. Env
```bash
cp .env.example .env   # fill in EXPO_PUBLIC_SUPABASE_URL + ANON_KEY
```

### 4. Run
```bash
bun run start          # then press i / a, or scan with Expo Go
```

---

## SDK / New Architecture note
This scaffold targets **Expo SDK 52** (legacy arch still optional, `newArchEnabled: true` is fine).
The current line is SDK 55/56 where the **New Architecture is mandatory** and Reanimated v4 ships —
but Reanimated v4 + NativeWind needs NativeWind v5, and `rn-swiper-list` rides on Reanimated, so the
54/Reanimated-3/NativeWind-4 combo is the smoothest for an MVP. When you bump to 55+:
- move NativeWind to v5,
- expect a Reanimated v3→v4 migration,
- on SDK 56 run the expo-router/react-navigation import codemod.

## Build out next
- Swap the `±1.5` score band / plug in the real scoring model behind `get_candidates`.
- Push delivery: send Expo push on `matches` insert and new `messages` (DB webhook → Edge Function).
- Multi-photo profiles + reorder; profile editing screen.
- Report/block flow (table + RLS) — needed before any public launch.
- RevenueCat paywall when you add paid tiers.

## Product / compliance reminders
- Keep the score an **internal signal**, not a headline number shown to users — public "hot-or-not"
  ranking risks App Store review (Apple 1.1.x) and is rough on user wellbeing.
- 18+ is enforced in the DB; keep it enforced in the UI too.
- Moderation is load-bearing, not optional — it runs on every upload before a photo is visible.
