-- Add looksmaxing analysis columns to profiles
alter table public.profiles
  add column if not exists looksmax_scores    jsonb,
  add column if not exists looksmax_analyzed_at timestamptz;
