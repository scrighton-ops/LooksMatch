-- =============================================================
-- LooksMatch — dev seed data
-- Run in: Supabase dashboard → SQL Editor
-- Creates 10 fake users with profiles ready to appear in the deck.
-- =============================================================

do $$
declare
  u record;
  users jsonb := '[
    {"email":"alex@seed.dev",    "name":"Alex",    "gender":"man",    "interested_in":["woman"],           "bio":"Focused on maximising every metric.",   "score":7.2, "birthdate":"1998-03-12"},
    {"email":"brianna@seed.dev", "name":"Brianna", "gender":"woman",  "interested_in":["man"],             "bio":"Sharp jawline appreciator.",            "score":7.8, "birthdate":"2000-06-22"},
    {"email":"cole@seed.dev",    "name":"Cole",    "gender":"man",    "interested_in":["woman","man"],      "bio":"Discipline is the real glow-up.",       "score":6.9, "birthdate":"1997-11-04"},
    {"email":"diana@seed.dev",   "name":"Diana",   "gender":"woman",  "interested_in":["man","woman"],      "bio":"High standards, higher cheekbones.",    "score":8.1, "birthdate":"1999-08-17"},
    {"email":"ethan@seed.dev",   "name":"Ethan",   "gender":"man",    "interested_in":["woman"],           "bio":"Skin care routine longer than my CV.",  "score":7.5, "birthdate":"2001-01-30"},
    {"email":"faye@seed.dev",    "name":"Faye",    "gender":"woman",  "interested_in":["man"],             "bio":"Symmetry is everything.",               "score":7.3, "birthdate":"1998-05-09"},
    {"email":"gabriel@seed.dev", "name":"Gabriel", "gender":"man",    "interested_in":["man","woman"],      "bio":"Built different. Literally.",           "score":8.4, "birthdate":"1996-12-01"},
    {"email":"hana@seed.dev",    "name":"Hana",    "gender":"woman",  "interested_in":["woman","man"],      "bio":"Aesthetic excellence is a lifestyle.",  "score":6.8, "birthdate":"2002-03-25"},
    {"email":"ivan@seed.dev",    "name":"Ivan",    "gender":"man",    "interested_in":["woman"],           "bio":"Cold showers, clean diet, clear skin.",  "score":7.1, "birthdate":"1999-07-14"},
    {"email":"jade@seed.dev",    "name":"Jade",    "gender":"woman",  "interested_in":["man"],             "bio":"Canthal tilt? Positive only.",          "score":7.9, "birthdate":"2000-10-03"}
  ]';
  uid uuid;
begin
  for u in select * from jsonb_array_elements(users) as t(row)
  loop
    -- Re-use existing auth user if already seeded, otherwise create one
    select id into uid from auth.users where email = u.row->>'email';

    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users (
        id, instance_id, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data,
        aud, role
      ) values (
        uid,
        '00000000-0000-0000-0000-000000000000',
        u.row->>'email',
        crypt('Seed1234!', gen_salt('bf')),
        now(), now(), now(),
        '{"provider":"email","providers":["email"]}',
        '{}',
        'authenticated',
        'authenticated'
      );
    end if;

    -- Create profile
    insert into public.profiles (
      id, display_name, bio, birthdate, gender,
      interested_in, score, onboarding_complete
    ) values (
      uid,
      u.row->>'name',
      u.row->>'bio',
      (u.row->>'birthdate')::date,
      u.row->>'gender',
      array(select jsonb_array_elements_text(u.row->'interested_in')),
      (u.row->>'score')::numeric,
      true
    )
    on conflict (id) do update set
      display_name     = excluded.display_name,
      bio              = excluded.bio,
      score            = excluded.score,
      onboarding_complete = true;

  end loop;
end $$;
