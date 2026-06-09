-- ============================================================
-- LooksMatch initial schema
-- Postgres / Supabase. Enable RLS on everything by default.
-- ============================================================

-- ---------- profiles ----------
create table public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  display_name        text not null,
  bio                 text,
  birthdate           date not null,
  gender              text not null check (gender in ('man','woman','nonbinary','other')),
  interested_in       text[] not null default '{}',
  -- Internal matching signal (NOT shown as a public "rating").
  score               numeric(4,2),
  score_count         integer not null default 0,
  onboarding_complete boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- Hard 18+ gate at the database level.
  constraint adult_only check (birthdate <= (current_date - interval '18 years'))
);

-- ---------- photos ----------
create table public.photos (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles(id) on delete cascade,
  storage_path      text not null,
  position          smallint not null default 0,
  is_primary        boolean not null default false,
  moderation_status text not null default 'pending'
                      check (moderation_status in ('pending','approved','rejected')),
  moderation_scores jsonb,
  created_at        timestamptz not null default now()
);
create index photos_user_idx on public.photos(user_id);

-- ---------- swipes ----------
create table public.swipes (
  id         uuid primary key default gen_random_uuid(),
  swiper_id  uuid not null references public.profiles(id) on delete cascade,
  swipee_id  uuid not null references public.profiles(id) on delete cascade,
  direction  text not null check (direction in ('like','pass')),
  created_at timestamptz not null default now(),
  unique (swiper_id, swipee_id),
  check (swiper_id <> swipee_id)
);
create index swipes_swipee_idx on public.swipes(swipee_id);

-- ---------- matches ----------
-- Canonical ordering: user_a < user_b so each pair is stored once.
create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  user_a     uuid not null references public.profiles(id) on delete cascade,
  user_b     uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);

-- ---------- messages ----------
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index messages_match_idx on public.messages(match_id, created_at);

-- ---------- push tokens ----------
create table public.push_tokens (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  token      text not null,
  platform   text,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

-- ============================================================
-- Mutual-like -> match trigger
-- ============================================================
create or replace function public.handle_new_swipe()
returns trigger
language plpgsql
security definer set search_path = public as $$
declare
  a uuid;
  b uuid;
begin
  if new.direction <> 'like' then
    return new;
  end if;

  -- Did the other person already like me?
  if exists (
    select 1 from swipes s
    where s.swiper_id = new.swipee_id
      and s.swipee_id = new.swiper_id
      and s.direction = 'like'
  ) then
    a := least(new.swiper_id, new.swipee_id);
    b := greatest(new.swiper_id, new.swipee_id);
    insert into matches (user_a, user_b)
    values (a, b)
    on conflict (user_a, user_b) do nothing;
  end if;

  return new;
end;
$$;

create trigger trg_handle_new_swipe
  after insert on public.swipes
  for each row execute function public.handle_new_swipe();

-- ============================================================
-- Candidate feed: score-banded, preference-aware, dedup'd.
-- This is the "pair against people near your score" core.
-- ============================================================
create or replace function public.get_candidates(p_limit integer default 20)
returns table (
  id            uuid,
  display_name  text,
  bio           text,
  age           integer,
  score         numeric,
  primary_photo text
)
language sql
security definer set search_path = public as $$
  with me as (select * from profiles where id = auth.uid())
  select
    p.id,
    p.display_name,
    p.bio,
    date_part('year', age(p.birthdate))::integer as age,
    p.score,
    (
      select ph.storage_path from photos ph
      where ph.user_id = p.id
        and ph.is_primary
        and ph.moderation_status = 'approved'
      order by ph.position
      limit 1
    ) as primary_photo
  from profiles p, me
  where p.id <> me.id
    and p.onboarding_complete
    and p.gender = any(me.interested_in)        -- they match my preference
    and me.gender = any(p.interested_in)        -- I match theirs
    and not exists (                            -- haven't swiped them yet
      select 1 from swipes s
      where s.swiper_id = me.id and s.swipee_id = p.id
    )
    and (                                        -- score band: within ±1.5
      me.score is null or p.score is null
      or abs(p.score - me.score) <= 0.75
    )
  order by
    abs(coalesce(p.score, me.score, 0) - coalesce(me.score, 0)) asc nulls last,
    random()
  limit p_limit;
$$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles    enable row level security;
alter table public.photos      enable row level security;
alter table public.swipes      enable row level security;
alter table public.matches     enable row level security;
alter table public.messages    enable row level security;
alter table public.push_tokens enable row level security;

-- profiles: anyone authenticated can read (needed for candidate display);
-- you may tighten this to a view exposing fewer columns later.
create policy "profiles readable by authenticated"
  on public.profiles for select to authenticated using (true);
create policy "insert own profile"
  on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile"
  on public.profiles for update to authenticated using (id = auth.uid());

-- photos: see your own always; see others' only once approved.
create policy "read own or approved photos"
  on public.photos for select to authenticated
  using (user_id = auth.uid() or moderation_status = 'approved');
create policy "insert own photos"
  on public.photos for insert to authenticated with check (user_id = auth.uid());
create policy "update own photos"
  on public.photos for update to authenticated using (user_id = auth.uid());

-- swipes: only your own.
create policy "insert own swipes"
  on public.swipes for insert to authenticated with check (swiper_id = auth.uid());
create policy "read own swipes"
  on public.swipes for select to authenticated using (swiper_id = auth.uid());

-- matches: only pairs you're part of (trigger creates them, no direct insert).
create policy "read own matches"
  on public.matches for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

-- messages: read/write only within your own matches.
create policy "read messages in my matches"
  on public.messages for select to authenticated
  using (exists (
    select 1 from matches m
    where m.id = match_id and (m.user_a = auth.uid() or m.user_b = auth.uid())
  ));
create policy "send messages in my matches"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from matches m
      where m.id = match_id and (m.user_a = auth.uid() or m.user_b = auth.uid())
    )
  );

-- push tokens: only your own.
create policy "manage own push tokens"
  on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- Storage: private photos bucket
-- ============================================================
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

-- Users can manage only files under a folder named after their own uid.
create policy "users manage own photo files"
  on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
