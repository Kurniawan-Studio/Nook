-- STEP 1 of 4 - tables and indexes for learner-owned material.
-- Paste this whole file into the SQL editor and press Run.

-- Learner-owned materials --------------------------------------------------
-- The learner brings their own material. The app turns it into skills and
-- questions; everything stays private to the person who added it.

create table if not exists public.learning_materials (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 2 and 160),
  body        text not null check (char_length(btrim(body)) between 40 and 20000),
  source      text not null default 'text' check (source in ('text', 'topic')),
  status      text not null default 'pending' check (status in ('pending', 'ready', 'failed')),
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.material_skills (
  id                uuid primary key default gen_random_uuid(),
  material_id       uuid not null references public.learning_materials (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  slug              text not null,
  title             text not null,
  summary           text not null default '',
  order_index       integer not null default 0,
  mastery           numeric not null default 0 check (mastery between 0 and 100),
  confidence        numeric not null default 0 check (confidence between 0 and 1),
  attempts          integer not null default 0 check (attempts >= 0),
  last_practiced_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (material_id, slug)
);

create table if not exists public.material_challenges (
  id                uuid primary key default gen_random_uuid(),
  material_id       uuid not null references public.learning_materials (id) on delete cascade,
  skill_id          uuid not null references public.material_skills (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  challenge_key     text not null,
  type              text not null check (type in ('multiple-choice', 'true-false', 'ordering', 'short-answer')),
  difficulty        integer not null default 1 check (difficulty between 1 and 4),
  prompt            text not null,
  options           jsonb,
  correct_option_id text,
  accepted_answers  text[],
  correct_order     text[],
  explanation       text not null default '',
  hint              text not null default '',
  order_index       integer not null default 0,
  created_at        timestamptz not null default now(),
  unique (material_id, challenge_key)
);

create table if not exists public.material_attempts (
  user_id            uuid not null references auth.users (id) on delete cascade,
  challenge_id       uuid not null references public.material_challenges (id) on delete cascade,
  skill_id           uuid not null references public.material_skills (id) on delete cascade,
  material_id        uuid not null references public.learning_materials (id) on delete cascade,
  session_id         uuid,
  difficulty         integer not null default 1 check (difficulty between 1 and 4),
  is_correct         boolean not null default false,
  response           jsonb not null default 'null'::jsonb,
  time_spent_seconds integer not null default 0 check (time_spent_seconds >= 0),
  hints_used         integer not null default 0 check (hints_used >= 0),
  attempted_at       timestamptz not null default now(),
  primary key (user_id, challenge_id)
);

-- One row per finished session on a learner-owned material. Minutes and
-- mastery deltas live here so the weekly view never has to invent them.
create table if not exists public.material_sessions (
  id               uuid primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  material_id      uuid not null references public.learning_materials (id) on delete cascade,
  skill_id         uuid not null references public.material_skills (id) on delete cascade,
  duration_minutes integer not null default 0 check (duration_minutes between 0 and 180),
  mastery_delta    integer not null default 0,
  attempt_count    integer not null default 0 check (attempt_count >= 0),
  created_at       timestamptz not null default now()
);

create index if not exists learning_materials_user_idx
  on public.learning_materials (user_id, created_at desc);
create index if not exists material_skills_material_idx
  on public.material_skills (material_id, order_index);
create index if not exists material_challenges_skill_idx
  on public.material_challenges (skill_id, difficulty);
create index if not exists material_attempts_material_idx
  on public.material_attempts (user_id, material_id);
create index if not exists material_sessions_user_idx
  on public.material_sessions (user_id, created_at desc);
