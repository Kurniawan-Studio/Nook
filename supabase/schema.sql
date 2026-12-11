-- =============================================================================
-- NOOK · Supabase schema
-- =============================================================================
-- Apply:
--   1. Supabase Dashboard → SQL Editor
--   2. Paste this entire file → Run
--   3. Safe to re-run: every statement is idempotent (create if not exists,
--      create or replace, on conflict do update, drop policy if exists).
--
-- Contents:
--   1. Tables           content + learner state
--   2. Indexes          the read paths the app actually performs
--   3. Triggers         updated_at maintenance
--   4. Row Level Security  learners only ever see their own rows
--   5. Grants           explicit, least-surprise privileges
--   6. app_private      internal helpers (not reachable from the API)
--   7. RPCs             nook_dashboard_stats, complete_learning_session,
--                       record_challenge_attempt
--   8. Seed content     mirrors the guided demo exactly
--
-- Notes on design:
--   * Content tables (learning_paths, skills, challenges, achievements) are
--     shared and read-only for learners. All learner state lives in separate
--     per-user tables, so progress is never mixed between accounts.
--   * Mastery is evidence, not a reward counter: complete_learning_session
--     replays the same bounded-evidence formula used by the app
--     (src/lib/learning-engine.ts → evidenceScore()).
--   * complete_learning_session is idempotent: committing the same session id
--     twice is a no-op, so a retried save can never double-count.
-- =============================================================================


-- 1. Tables -----------------------------------------------------------------

create table if not exists public.learning_paths (
  slug              text primary key,
  title             text not null,
  description       text not null default '',
  category          text not null default '',
  icon              text not null default 'chart'
                    check (icon in ('chart', 'atom', 'layers', 'code')),
  color             text not null default 'forest'
                    check (color in ('forest', 'sage', 'sand', 'slate')),
  estimated_minutes integer not null default 15 check (estimated_minutes > 0),
  -- Where "Continue" should send the learner. NULL until seeded.
  next_skill_slug   text,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.skills (
  slug                    text primary key,
  path_slug               text not null
                          references public.learning_paths (slug) on delete cascade,
  title                   text not null,
  description             text not null default '',
  order_index             integer not null default 0,
  prerequisite_skill_slug text references public.skills (slug) on delete set null,
  next_skill_slug         text references public.skills (slug) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create table if not exists public.challenges (
  id                text primary key,
  skill_slug        text not null references public.skills (slug) on delete cascade,
  type              text not null
                    check (type in ('multiple-choice', 'true-false', 'ordering', 'short-answer')),
  difficulty        integer not null default 1 check (difficulty between 1 and 4),
  eyebrow           text not null default '',
  prompt            text not null,
  context           text,
  options           jsonb,
  correct_option_id text,
  accepted_answers  text[],
  correct_order     text[],
  explanation       text not null default '',
  misconception     text,
  hint              text not null default '',
  estimated_minutes integer not null default 2 check (estimated_minutes > 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.achievements (
  slug        text primary key,
  name        text not null,
  description text not null default '',
  icon        text not null default 'seed'
              check (icon in ('seed', 'compass', 'spark', 'layers', 'anchor', 'crown')),
  tone        text not null default 'green'
              check (tone in ('green', 'white', 'grey')),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Learner state ---------------------------------------------------------------

create table if not exists public.user_skill_progress (
  user_id           uuid not null references auth.users (id) on delete cascade,
  skill_slug        text not null references public.skills (slug) on delete cascade,
  mastery           numeric not null default 0 check (mastery between 0 and 100),
  confidence        numeric not null default 0 check (confidence between 0 and 1),
  attempts          integer not null default 0 check (attempts >= 0),
  last_practiced_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  primary key (user_id, skill_slug)
);

create table if not exists public.learning_sessions (
  id               uuid primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  path_slug        text not null references public.learning_paths (slug) on delete cascade,
  skill_slug       text not null references public.skills (slug) on delete cascade,
  duration_minutes integer not null default 0 check (duration_minutes between 0 and 180),
  mastery_delta    integer not null default 0,
  attempt_count    integer not null default 0 check (attempt_count >= 0),
  created_at       timestamptz not null default now()
);

-- Latest evidence per challenge. `corrected` remembers a challenge that was
-- wrong once and right later: that is the honest version of "fixed a
-- misconception".
create table if not exists public.learning_attempts (
  user_id            uuid not null references auth.users (id) on delete cascade,
  -- Soft reference to public.challenges.id on purpose: challenge bank edits
  -- must never block a learner from saving a session.
  challenge_id       text not null,
  skill_slug         text not null references public.skills (slug) on delete cascade,
  session_id         uuid,
  difficulty         integer not null default 1 check (difficulty between 1 and 4),
  is_correct         boolean not null default false,
  corrected          boolean not null default false,
  response           jsonb not null default 'null'::jsonb,
  time_spent_seconds integer not null default 0 check (time_spent_seconds >= 0),
  hints_used         integer not null default 0 check (hints_used >= 0),
  attempted_at       timestamptz not null default now(),
  primary key (user_id, challenge_id)
);

create table if not exists public.learning_goals (
  id            text primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 2 and 100),
  target_value  integer not null check (target_value between 1 and 1000),
  current_value integer not null default 0 check (current_value between 0 and 1000),
  unit          text not null default 'minutes'
                check (unit in ('minutes', 'skills', 'sessions')),
  cadence       text not null default 'flexible'
                check (cadence in ('daily', 'weekdays', 'weekly', 'flexible')),
  completed     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  display_name           text not null default 'Learner'
                         check (char_length(btrim(display_name)) between 2 and 80),
  session_length_minutes integer not null default 15
                         check (session_length_minutes between 10 and 45),
  difficulty_mode        text not null default 'adaptive'
                         check (difficulty_mode in ('adaptive', 'gentle', 'challenging')),
  pace                   text not null default 'steady'
                         check (pace in ('slow', 'steady', 'intensive')),
  break_every_minutes    integer not null default 20
                         check (break_every_minutes between 10 and 30),
  reduced_motion         boolean not null default false,
  sound_effects          boolean not null default false,
  reminders_enabled      boolean not null default false,
  reminder_time          text not null default '19:00'
                         check (reminder_time ~ '^[0-9]{2}:[0-9]{2}$'),
  learning_goal          text not null default ''
                         check (char_length(learning_goal) <= 240),
  -- Weekday indexes 0 (Sun) .. 6 (Sat), unique, any subset.
  weekly_days            integer[] not null default '{1,2,4,6}'
                         check (cardinality(weekly_days) <= 7
                                and weekly_days <@ array[0, 1, 2, 3, 4, 5, 6]),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table if not exists public.user_achievements (
  user_id        uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references public.achievements (slug) on delete cascade,
  earned_at      timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.activity_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null default 'session'
             check (kind in ('mastery', 'correction', 'milestone', 'session')),
  title      text not null,
  detail     text not null default '',
  skill_slug text,
  created_at timestamptz not null default now()
);

-- learning_paths.next_skill_slug intentionally has NO foreign key to skills.
-- Two relationships between the same pair of tables make PostgREST refuse the
-- "skills(*)" embed (PGRST201: more than one relationship was found), which
-- would break the dashboard query. The pointer is always written by the RPC
-- from skills.next_skill_slug, which is protected by a foreign key.
alter table public.learning_paths
  drop constraint if exists learning_paths_next_skill_slug_fkey;


-- 2. Indexes ----------------------------------------------------------------

create index if not exists skills_path_idx
  on public.skills (path_slug, order_index);
create index if not exists challenges_skill_idx
  on public.challenges (skill_slug, difficulty);
create index if not exists learning_sessions_user_idx
  on public.learning_sessions (user_id, created_at desc);
create index if not exists learning_attempts_user_skill_idx
  on public.learning_attempts (user_id, skill_slug);
create index if not exists learning_attempts_user_time_idx
  on public.learning_attempts (user_id, attempted_at desc);
create index if not exists learning_goals_user_idx
  on public.learning_goals (user_id);
create index if not exists user_achievements_user_idx
  on public.user_achievements (user_id, achievement_id);
create index if not exists activity_events_user_idx
  on public.activity_events (user_id, created_at desc);


-- 3. Triggers ----------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'learning_paths', 'skills', 'challenges', 'achievements',
    'user_skill_progress', 'learning_goals', 'user_preferences'
  ]
  loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end;
$$;


-- 4. Row Level Security -------------------------------------------------------

alter table public.learning_paths     enable row level security;
alter table public.skills             enable row level security;
alter table public.challenges         enable row level security;
alter table public.achievements       enable row level security;
alter table public.user_skill_progress enable row level security;
alter table public.learning_sessions  enable row level security;
alter table public.learning_attempts  enable row level security;
alter table public.learning_goals     enable row level security;
alter table public.user_preferences   enable row level security;
alter table public.user_achievements  enable row level security;
alter table public.activity_events    enable row level security;

-- Shared content: readable by signed-in learners, never writable from the API.
drop policy if exists "content is readable" on public.learning_paths;
create policy "content is readable" on public.learning_paths
  for select to authenticated using (true);

drop policy if exists "content is readable" on public.skills;
create policy "content is readable" on public.skills
  for select to authenticated using (true);

drop policy if exists "content is readable" on public.challenges;
create policy "content is readable" on public.challenges
  for select to authenticated using (true);

drop policy if exists "content is readable" on public.achievements;
create policy "content is readable" on public.achievements
  for select to authenticated using (true);

-- Learner-owned rows: strictly scoped to the signed-in account.
drop policy if exists "own rows" on public.user_skill_progress;
create policy "own rows" on public.user_skill_progress
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.learning_sessions;
create policy "own rows" on public.learning_sessions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.learning_attempts;
create policy "own rows" on public.learning_attempts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.learning_goals;
create policy "own rows" on public.learning_goals
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.user_preferences;
create policy "own rows" on public.user_preferences
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.user_achievements;
create policy "own rows" on public.user_achievements
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.activity_events;
create policy "own rows" on public.activity_events
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));


-- 5. Grants ------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

grant select on public.learning_paths, public.skills,
                public.challenges, public.achievements
  to anon, authenticated;

grant select, insert, update, delete on
  public.user_skill_progress, public.learning_sessions,
  public.learning_attempts, public.learning_goals,
  public.user_preferences, public.user_achievements,
  public.activity_events
  to authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;


-- 6. app_private --------------------------------------------------------------
-- Internal helpers. The schema is not granted to anon/authenticated, so these
-- are reachable only from the security-definer functions below.

create schema if not exists app_private;

create or replace function app_private.stage_for_mastery(p_mastery numeric)
returns text
language sql
immutable
as $$
  select case
    when p_mastery >= 90 then 'mastered'
    when p_mastery >= 75 then 'fluent'
    when p_mastery >= 50 then 'independent'
    when p_mastery > 0   then 'learning'
    else 'new'
  end;
$$;

-- Writes one attempt, keeping the latest evidence per challenge.
create or replace function app_private.record_attempt(
  p_user_id uuid,
  p_session_id uuid,
  p_skill_slug text,
  p_attempt jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_challenge_id text := p_attempt->>'challengeId';
  v_skill        text := coalesce(nullif(p_attempt->>'skillId', ''), p_skill_slug);
  v_correct      boolean := coalesce((p_attempt->>'correct')::boolean, false);
  v_difficulty   integer;
  v_hints        integer;
  v_seconds      integer;
begin
  if v_challenge_id is null or btrim(v_challenge_id) = '' then
    raise exception 'Each attempt needs a challengeId.' using errcode = '22023';
  end if;

  v_difficulty := least(4, greatest(1, coalesce((p_attempt->>'difficulty')::integer, 1)));
  v_hints      := least(10, greatest(0, coalesce((p_attempt->>'hintsUsed')::integer, 0)));
  v_seconds    := least(7200, greatest(0, coalesce((p_attempt->>'timeSpentSeconds')::integer, 0)));

  insert into public.learning_attempts (
    user_id, session_id, skill_slug, challenge_id, difficulty, is_correct,
    response, time_spent_seconds, hints_used, attempted_at
  ) values (
    p_user_id, p_session_id, v_skill, v_challenge_id, v_difficulty, v_correct,
    coalesce(p_attempt->'response', 'null'::jsonb), v_seconds, v_hints, now()
  )
  on conflict (user_id, challenge_id) do update
    set session_id         = excluded.session_id,
        skill_slug         = excluded.skill_slug,
        difficulty         = excluded.difficulty,
        is_correct         = excluded.is_correct,
        response           = excluded.response,
        time_spent_seconds = excluded.time_spent_seconds,
        hints_used         = excluded.hints_used,
        -- "wrong before, right now" is what earning a correction means.
        corrected          = public.learning_attempts.corrected
                             or (public.learning_attempts.is_correct = false
                                 and excluded.is_correct = true),
        attempted_at       = excluded.attempted_at;
end;
$$;

-- Folds a batch of attempts into the skill's mastery estimate.
-- This is the SQL twin of updateMastery()/evidenceScore() in
-- src/lib/learning-engine.ts — keep the two in step.
create or replace function app_private.apply_skill_evidence(
  p_user_id uuid,
  p_skill_slug text,
  p_attempts jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_mastery       numeric := 0;
  v_confidence    numeric := 0;
  v_count         integer := 0;
  v_elem          jsonb;
  v_difficulty    integer;
  v_correct       boolean;
  v_hints         integer;
  v_seconds       integer;
  v_weight        numeric;
  v_hint_penalty  numeric;
  v_hesitation    numeric;
  v_raw           numeric;
  v_learning_rate numeric;
  v_score         numeric;
begin
  select coalesce(u.mastery, 0), coalesce(u.confidence, 0)
    into v_mastery, v_confidence
    from public.user_skill_progress u
   where u.user_id = p_user_id and u.skill_slug = p_skill_slug;

  if not found then
    v_mastery := 0;
    v_confidence := 0;
  end if;

  for v_elem in
    select t.elem
      from jsonb_array_elements(coalesce(p_attempts, '[]'::jsonb))
           with ordinality as t(elem, ord)
     where coalesce(nullif(t.elem->>'skillId', ''), p_skill_slug) = p_skill_slug
     order by t.ord
  loop
    v_count := v_count + 1;

    v_difficulty := least(4, greatest(1, coalesce((v_elem->>'difficulty')::integer, 1)));
    v_correct    := coalesce((v_elem->>'correct')::boolean, false);
    v_hints      := least(10, greatest(0, coalesce((v_elem->>'hintsUsed')::integer, 0)));
    v_seconds    := least(7200, greatest(0, coalesce((v_elem->>'timeSpentSeconds')::integer, 0)));

    -- Difficulty raises the value of evidence; hints and hesitation reduce it.
    v_weight       := 0.62 + v_difficulty * 0.06;
    v_hint_penalty := least(0.2, v_hints * 0.07);

    if v_seconds > 90 then
      v_hesitation := 0.1;
    elsif v_seconds > 45 then
      v_hesitation := 0.04;
    else
      v_hesitation := 0;
    end if;

    if v_correct then
      v_raw := v_weight - v_hint_penalty - v_hesitation;
    else
      v_raw := -0.14;
    end if;

    -- Confident estimates move less; a fresh skill can still establish a base.
    v_learning_rate := 0.14 + (1 - v_confidence) * 0.16;
    v_score := least(0.22, greatest(-0.22, v_raw * v_learning_rate));

    v_mastery    := least(100, greatest(0, v_mastery + v_score * 100));
    v_confidence := least(1, greatest(0,
      v_confidence
      + (case when v_correct then 0.1 else 0.045 end)
      - (case when v_hints > 0 then 0.025 else 0 end)));
  end loop;

  v_mastery    := round(v_mastery);
  v_confidence := round(v_confidence * 100) / 100;

  if v_count > 0 then
    insert into public.user_skill_progress (
      user_id, skill_slug, mastery, confidence, attempts, last_practiced_at
    ) values (
      p_user_id, p_skill_slug, v_mastery, v_confidence, v_count, now()
    )
    on conflict (user_id, skill_slug) do update
      set mastery           = excluded.mastery,
          confidence        = excluded.confidence,
          attempts          = public.user_skill_progress.attempts + excluded.attempts,
          last_practiced_at = excluded.last_practiced_at;
  end if;

  return jsonb_build_object(
    'mastery', v_mastery,
    'confidence', v_confidence,
    'attempts', v_count
  );
end;
$$;


-- 7. RPCs --------------------------------------------------------------------

-- Reads every piece of learner-specific state the dashboard needs in one
-- round trip: skill progress, the rolling7-day window, the personal best and
-- achievement progress derived from real evidence.
create or replace function public.nook_dashboard_stats()
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  with me as (
    select auth.uid() as uid
  ),
  skill_rows as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', p.skill_slug,
          'mastery', p.mastery,
          'confidence', p.confidence,
          'attempts', p.attempts,
          'lastPracticedAt', p.last_practiced_at
        )
        order by p.skill_slug
      ),
      '[]'::jsonb
    ) as value
    from public.user_skill_progress p
    join me on p.user_id = me.uid
  ),
  days as (
    select generate_series(
      (current_date - 6)::timestamp,
      current_date::timestamp,
      interval '1 day'
    )::date as day
  ),
  week as (
    select d.day,
           coalesce(sum(s.duration_minutes), 0) as minutes,
           coalesce(sum(s.mastery_delta), 0)    as mastery_delta,
           count(s.id)                          as sessions
      from days d
      left join public.learning_sessions s
        on s.user_id = (select uid from me)
       and s.created_at >= d.day
       and s.created_at < d.day + 1
     group by d.day
     order by d.day
  ),
  week_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'day', case extract(dow from w.day)::int
                   when 0 then 'Sun' when 1 then 'Mon' when 2 then 'Tue'
                   when 3 then 'Wed' when 4 then 'Thu' when 5 then 'Fri'
                   else 'Sat' end,
          'date', w.day,
          'minutes', w.minutes,
          'masteryDelta', w.mastery_delta,
          'sessions', w.sessions,
          'isToday', w.day = current_date
        )
        order by w.day
      ),
      '[]'::jsonb
    ) as value
    from week w
  ),
  best as (
    select s.duration_minutes, s.created_at
      from public.learning_sessions s
      join me on s.user_id = me.uid
     order by s.duration_minutes desc, s.created_at desc
     limit 1
  ),
  path_next as (
    -- Where each learner should continue: the first skill of the path they
    -- have not mastered yet. This is per learner, never shared.
    select lp.slug as path_slug,
           (
             select s2.slug
               from public.skills s2
               left join public.user_skill_progress p2
                 on p2.skill_slug = s2.slug and p2.user_id = me.uid
              where s2.path_slug = lp.slug
                and coalesce(p2.mastery, 0) < 90
              order by s2.order_index
              limit 1
           ) as next_skill,
           (
             select s3.slug
               from public.skills s3
              where s3.path_slug = lp.slug
              order by s3.order_index
              limit 1
           ) as first_skill
      from public.learning_paths lp
      cross join me
  ),
  paths_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', path_slug,
          'nextSkill', coalesce(next_skill, first_skill)
        )
        order by path_slug
      ),
      '[]'::jsonb
    ) as value
    from path_next
  ),
  evidence as (
    select
      (select count(*) from public.learning_sessions s where s.user_id = me.uid) as sessions,
      (select count(distinct s.created_at::date)
         from public.learning_sessions s where s.user_id = me.uid)              as active_days,
      (select count(*) from public.learning_attempts a
         where a.user_id = me.uid and a.corrected)                              as corrections,
      (select count(*) from public.learning_attempts a
         where a.user_id = me.uid and a.is_correct and a.difficulty = 4)        as depth,
      (select count(*) from public.user_skill_progress p
         where p.user_id = me.uid and p.mastery >= 50)                          as independent
      from me
  ),
  path_scores as (
    select s.path_slug,
           count(s.slug) as total,
           count(s.slug) filter (where coalesce(p.mastery, 0) >= 90) as mastered
      from public.skills s
      join public.learning_paths lp on lp.slug = s.path_slug
      cross join me
      left join public.user_skill_progress p
        on p.skill_slug = s.slug and p.user_id = me.uid
     group by s.path_slug
  ),
  achievement_rows as (
    select a.slug,
           case a.slug
             when 'ach-first-concept' then least(1.0, e.sessions::numeric)
             when 'ach-correction'    then least(1.0, e.corrections::numeric)
             when 'ach-streak-free'   then least(1.0, e.active_days::numeric / 5.0)
             when 'ach-independent'   then least(1.0, e.independent::numeric / 3.0)
             when 'ach-depth'         then least(1.0, e.depth::numeric / 5.0)
             when 'ach-path'          then least(1.0, coalesce(
                     (select max(mastered::numeric / nullif(total, 0)) from path_scores), 0))
             else 0.0
           end as progress,
           ua.earned_at
      from public.achievements a
      cross join evidence e
      cross join me
      left join public.user_achievements ua
        on ua.achievement_id = a.slug and ua.user_id = me.uid
  ),
  achievement_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', r.slug,
          'progress', round(r.progress, 4),
          'earned', r.earned_at is not null or r.progress >= 1,
          'earnedAt', r.earned_at
        )
        order by r.slug
      ),
      '[]'::jsonb
    ) as value
    from achievement_rows r
  )
  select jsonb_build_object(
    'skills', (select value from skill_rows),
    'paths', (select value from paths_json),
    'weekly', (select value from week_json),
    'personalBest', coalesce(
      (select jsonb_build_object(
         'label', 'Longest focused session',
         'value', b.duration_minutes || ' min',
         'detail', 'Your deepest session so far, on ' ||
                   case extract(dow from b.created_at::date)::int
                     when 0 then 'Sunday'    when 1 then 'Monday'
                     when 2 then 'Tuesday'   when 3 then 'Wednesday'
                     when 4 then 'Thursday'  when 5 then 'Friday'
                     else 'Saturday' end || '.'
         )
         from best b),
      jsonb_build_object(
         'label', 'Longest focused session',
         'value', '—',
         'detail', 'Finish a session to set your first benchmark.')
    ),
    'achievements', (select value from achievement_json)
  );
$$;

-- Commits a finished session: attempts → evidence → mastery → goals → feed →
-- achievements. Idempotent per session id, and safe against retries.
create or replace function public.complete_learning_session(
  p_session_id uuid,
  p_path_slug text,
  p_skill_slug text,
  p_duration_minutes integer,
  p_attempts jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid           uuid := (select auth.uid());
  v_attempts      jsonb := coalesce(p_attempts, '[]'::jsonb);
  v_recorded      uuid;
  v_attempt_count integer := 0;
  v_prev_mastery  numeric := 0;
  v_next_mastery  numeric := 0;
  v_prev_stage    text;
  v_next_stage    text;
  v_delta         integer;
  v_progress      jsonb;
  v_skill_title   text;
  v_next_slug     text;
  v_earned        text[] := array[]::text[];
  v_ach           record;
  v_elem          jsonb;
begin
  if v_uid is null then
    raise exception 'Sign in before saving a session.' using errcode = '42501';
  end if;
  if p_path_slug is null or btrim(p_path_slug) = ''
     or p_skill_slug is null or btrim(p_skill_slug) = '' then
    raise exception 'A path and a skill are required.' using errcode = '22023';
  end if;
  if jsonb_typeof(v_attempts) <> 'array' then
    raise exception 'p_attempts must be a JSON array.' using errcode = '22023';
  end if;
  if p_duration_minutes is null or p_duration_minutes < 0 or p_duration_minutes > 180 then
    raise exception 'Duration must be between 0 and 180 minutes.' using errcode = '22023';
  end if;

  -- A session id can only ever be committed once: retries are no-ops.
  insert into public.learning_sessions (
    id, user_id, path_slug, skill_slug, duration_minutes, attempt_count
  ) values (
    p_session_id, v_uid, p_path_slug, p_skill_slug, p_duration_minutes,
    jsonb_array_length(v_attempts)
  )
  on conflict (id) do nothing
  returning id into v_recorded;

  if v_recorded is null then
    return jsonb_build_object(
      'recorded', false,
      'reason', 'session-already-saved',
      'sessionId', p_session_id
    );
  end if;

  select coalesce(u.mastery, 0) into v_prev_mastery
    from public.user_skill_progress u
   where u.user_id = v_uid and u.skill_slug = p_skill_slug;
  if v_prev_mastery is null then
    v_prev_mastery := 0;
  end if;
  v_prev_stage := app_private.stage_for_mastery(round(v_prev_mastery));

  for v_elem in
    select t.elem
      from jsonb_array_elements(v_attempts) with ordinality as t(elem, ord)
     order by t.ord
  loop
    perform app_private.record_attempt(v_uid, p_session_id, p_skill_slug, v_elem);
    v_attempt_count := v_attempt_count + 1;
  end loop;

  v_progress     := app_private.apply_skill_evidence(v_uid, p_skill_slug, v_attempts);
  v_next_mastery := coalesce((v_progress->>'mastery')::numeric, v_prev_mastery);
  v_next_stage   := app_private.stage_for_mastery(round(v_next_mastery));
  v_delta        := round(v_next_mastery)::integer - round(v_prev_mastery)::integer;

  update public.learning_sessions
     set mastery_delta = v_delta
   where id = p_session_id and user_id = v_uid;

  -- Keep the catalog pointer in step with the skill chain. The per-learner
  -- "continue here" position is computed in nook_dashboard_stats(), so one
  -- learner's progress never moves another learner's starting point.
  select s.next_skill_slug, s.title
    into v_next_slug, v_skill_title
    from public.skills s
   where s.slug = p_skill_slug;

  if v_next_slug is not null then
    update public.learning_paths
       set next_skill_slug = v_next_slug
     where slug = p_path_slug
       and next_skill_slug is null;
  end if;

  -- Gentle goal progress: minutes and sessions count, nothing is penalised.
  update public.learning_goals g
     set current_value = s.next_value,
         completed = s.next_value >= g.target_value
    from (
      select id,
             case
               when current_value >= target_value then current_value
               when unit = 'minutes' then least(current_value + p_duration_minutes, 1000)
               when unit = 'sessions' then least(current_value + 1, 1000)
               else current_value
             end as next_value
        from public.learning_goals
       where user_id = v_uid
         and unit in ('minutes', 'sessions')
    ) s
   where g.id = s.id
     and g.user_id = v_uid;

  insert into public.activity_events (user_id, kind, title, detail, skill_slug)
  values (
    v_uid,
    'session',
    'Learning session completed',
    'Your understanding of ' || coalesce(nullif(v_skill_title, ''), 'this concept')
      || ' became more reliable.',
    p_skill_slug
  );

  if v_next_stage <> v_prev_stage then
    insert into public.activity_events (user_id, kind, title, detail, skill_slug)
    values (
      v_uid,
      'milestone',
      'A new stage: ' || initcap(v_next_stage),
      coalesce(v_skill_title, 'This skill') || ' moved from ' || v_prev_stage
        || ' to ' || v_next_stage || '.',
      p_skill_slug
    );
  end if;

  -- Achievements are earned from evidence only, never from streak pressure.
  for v_ach in
    select elem->>'slug' as slug,
           (elem->>'progress')::numeric as progress
      from jsonb_array_elements(
             coalesce(public.nook_dashboard_stats()->'achievements', '[]'::jsonb)
           ) as t(elem)
     where (elem->>'progress')::numeric >= 1
  loop
    if exists (select 1 from public.achievements a where a.slug = v_ach.slug)
       and not exists (
         select 1 from public.user_achievements ua
          where ua.user_id = v_uid and ua.achievement_id = v_ach.slug
       ) then
      insert into public.user_achievements (user_id, achievement_id)
      values (v_uid, v_ach.slug);
      v_earned := array_append(v_earned, v_ach.slug);
    end if;
  end loop;

  return jsonb_build_object(
    'recorded', true,
    'sessionId', p_session_id,
    'skillId', p_skill_slug,
    'pathId', p_path_slug,
    'attempts', v_attempt_count,
    'previousMastery', v_prev_mastery,
    'mastery', v_next_mastery,
    'stage', v_next_stage,
    'stageChanged', v_next_stage <> v_prev_stage,
    'earned', to_jsonb(v_earned)
  );
end;
$$;

-- Records a single attempt outside a full session save (kept for incremental
-- saving; the app currently commits whole sessions).
create or replace function public.record_challenge_attempt(
  p_session_id uuid,
  p_skill_slug text,
  p_attempt jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid      uuid := (select auth.uid());
  v_progress jsonb;
begin
  if v_uid is null then
    raise exception 'Sign in before recording an attempt.' using errcode = '42501';
  end if;
  if p_skill_slug is null or btrim(p_skill_slug) = '' then
    raise exception 'A skill is required.' using errcode = '22023';
  end if;
  if p_attempt is null or jsonb_typeof(p_attempt) <> 'object' then
    raise exception 'p_attempt must be a JSON object.' using errcode = '22023';
  end if;

  perform app_private.record_attempt(v_uid, p_session_id, p_skill_slug, p_attempt);
  v_progress := app_private.apply_skill_evidence(
    v_uid, p_skill_slug, jsonb_build_array(p_attempt)
  );

  return jsonb_build_object(
    'skillId', p_skill_slug,
    'sessionId', p_session_id,
    'progress', v_progress
  );
end;
$$;

-- API surface: signed-in learners only.
revoke execute on function public.nook_dashboard_stats() from public, anon;
grant  execute on function public.nook_dashboard_stats() to authenticated, service_role;

revoke execute on function public.complete_learning_session(uuid, text, text, integer, jsonb)
  from public, anon;
grant  execute on function public.complete_learning_session(uuid, text, text, integer, jsonb)
  to authenticated, service_role;

revoke execute on function public.record_challenge_attempt(uuid, text, jsonb)
  from public, anon;
grant  execute on function public.record_challenge_attempt(uuid, text, jsonb)
  to authenticated, service_role;


-- 8. Seed content -------------------------------------------------------------
-- Same slugs as src/lib/demo-data.ts, so the guided demo and the database
-- describe one identical course catalog.

insert into public.learning_paths (
  slug, title, description, category, icon, color, estimated_minutes, sort_order
) values
  ('statistics-data-thinking', 'Statistics & Data Thinking',
   'Learn to question data, recognize bias, and make sound conclusions.',
   'Data literacy', 'chart', 'forest', 18, 1),
  ('cell-biology-foundations', 'Cell Biology Foundations',
   'Understand how cells organize, communicate, and generate energy.',
   'Natural science', 'atom', 'sage', 24, 2),
  ('design-thinking', 'Design Thinking in Practice',
   'Turn ambiguous human needs into testable ideas.',
   'Human-centered design', 'layers', 'sand', 15, 3),
  ('everyday-finance', 'Everyday Finance',
   'Build a calm, practical relationship with money.',
   'Personal finance', 'code', 'slate', 20, 4)
on conflict (slug) do update
  set title = excluded.title,
      description = excluded.description,
      category = excluded.category,
      icon = excluded.icon,
      color = excluded.color,
      estimated_minutes = excluded.estimated_minutes,
      sort_order = excluded.sort_order;

-- Phase 1: skill content (the prerequisite/next pointers are applied below).
insert into public.skills (slug, path_slug, title, description, order_index) values
  ('skill-data', 'statistics-data-thinking', 'Data & Distributions',
   'Read distributions and choose meaningful summaries.', 1),
  ('skill-probability', 'statistics-data-thinking', 'Probability Foundations',
   'Reason with chance, events, and independence.', 2),
  ('skill-sampling', 'statistics-data-thinking', 'Sampling & Bias',
   'Recognize how selection methods shape evidence.', 3),
  ('skill-inference', 'statistics-data-thinking', 'Inference & Uncertainty',
   'Interpret estimates without overclaiming.', 4),
  ('skill-regression', 'statistics-data-thinking', 'Regression Insights',
   'See relationships, residuals, and limits.', 5),

  ('cell-basics', 'cell-biology-foundations', 'What Makes a Cell Alive?',
   'Connect cell structures to their functions.', 1),
  ('cell-membranes', 'cell-biology-foundations', 'Membranes & Transport',
   'Follow molecules across selectively permeable boundaries.', 2),
  ('cell-energy', 'cell-biology-foundations', 'Cellular Energy',
   'Compare photosynthesis and cellular respiration.', 3),
  ('cell-cycle', 'cell-biology-foundations', 'The Cell Cycle',
   'See how cells grow, copy, and divide.', 4),

  ('design-empathy', 'design-thinking', 'Observe Before Solving',
   'Separate assumptions from observed needs.', 1),
  ('design-define', 'design-thinking', 'Frame the Right Problem',
   'Write focused, human-centered problem statements.', 2),
  ('design-ideate', 'design-thinking', 'Generate Without Judging',
   'Use constraints to expand the solution space.', 3),
  ('design-prototype', 'design-thinking', 'Test the Riskiest Assumption',
   'Choose small experiments that teach you the most.', 4),

  ('finance-cashflow', 'everyday-finance', 'See Your Cash Flow',
   'Understand what comes in, goes out, and remains.', 1),
  ('finance-buffer', 'everyday-finance', 'Build a Resilient Buffer',
   'Choose a safety margin that fits real life.', 2),
  ('finance-debt', 'everyday-finance', 'Understand Debt & Interest',
   'Compare rates, terms, and the cost of borrowing.', 3),
  ('finance-investing', 'everyday-finance', 'Start With Long-Term Investing',
   'Connect risk, time, and diversification.', 4)
on conflict (slug) do update
  set path_slug = excluded.path_slug,
      title = excluded.title,
      description = excluded.description,
      order_index = excluded.order_index;

-- Phase 2: the skill chain (each path loops back to its first skill).
update public.skills s
   set prerequisite_skill_slug = v.prereq_slug,
       next_skill_slug = v.next_slug
  from (values
    ('skill-data',        null::text,         'skill-probability'),
    ('skill-probability', 'skill-data',       'skill-sampling'),
    ('skill-sampling',    'skill-probability','skill-inference'),
    ('skill-inference',   'skill-sampling',   'skill-regression'),
    ('skill-regression',  'skill-inference',  'skill-data'),

    ('cell-basics',       null::text,         'cell-membranes'),
    ('cell-membranes',    'cell-basics',      'cell-energy'),
    ('cell-energy',       'cell-membranes',   'cell-cycle'),
    ('cell-cycle',        'cell-energy',      'cell-basics'),

    ('design-empathy',    null::text,         'design-define'),
    ('design-define',     'design-empathy',   'design-ideate'),
    ('design-ideate',     'design-define',    'design-prototype'),
    ('design-prototype',  'design-ideate',    'design-empathy'),

    ('finance-cashflow',  null::text,         'finance-buffer'),
    ('finance-buffer',    'finance-cashflow', 'finance-debt'),
    ('finance-debt',      'finance-buffer',   'finance-investing'),
    ('finance-investing', 'finance-debt',     'finance-cashflow')
  ) as v(slug, prereq_slug, next_slug)
 where s.slug = v.slug;

-- First position of each path; only set once so a learner's place is kept.
update public.learning_paths p
   set next_skill_slug = v.first_slug
  from (values
    ('statistics-data-thinking', 'skill-data'),
    ('cell-biology-foundations', 'cell-basics'),
    ('design-thinking',          'design-empathy'),
    ('everyday-finance',         'finance-cashflow')
  ) as v(slug, first_slug)
 where p.slug = v.slug
   and p.next_skill_slug is null;

-- Challenge bank ---------------------------------------------------------------
insert into public.challenges (
  id, skill_slug, type, difficulty, eyebrow, prompt, context, options,
  correct_option_id, accepted_answers, correct_order, explanation,
  misconception, hint, estimated_minutes
) values
  ('ch-sampling-1', 'skill-sampling', 'multiple-choice', 1, 'Build the idea',
   'A teacher wants every student in the school to have an equal chance of being selected for a survey. Which method is best?',
   null,
   '[{"id":"a","label":"Survey students who volunteer","detail":"People who volunteer may differ systematically."},{"id":"b","label":"Use a random number generator with the full student list","detail":"Every student has a known, equal chance."},{"id":"c","label":"Survey the first class that arrives","detail":"Arrival time may relate to the topic being studied."},{"id":"d","label":"Ask students to choose a friend","detail":"Friend networks introduce selection bias."}]'::jsonb,
   'b', null, null,
   'A random number generator applied to a complete list makes selection unpredictable and gives each student the same chance. The other methods let participation or convenience influence the sample.',
   'A large sample is not automatically representative. The selection method still matters.',
   'Look for the option where every person can be selected in the same way.', 2),

  ('ch-sampling-2', 'skill-sampling', 'true-false', 2, 'Check your reasoning',
   'Increasing the sample size will eliminate every kind of sampling bias.',
   null,
   '[{"id":"true","label":"True"},{"id":"false","label":"False"}]'::jsonb,
   'false', null, null,
   'A larger sample can reduce random sampling error, but it cannot repair a biased selection process. Bias and variability are different problems.',
   'Sample size addresses precision; it does not automatically address bias.',
   'Separate random error from systematic bias.', 2),

  ('ch-sampling-3', 'skill-sampling', 'multiple-choice', 3, 'Apply the idea',
   'A social media company surveys people who used the app after a redesign. Which concern is most important?',
   'The redesign was announced only to existing users.',
   '[{"id":"a","label":"Undercoverage bias","detail":"Only people who already used the app could respond."},{"id":"b","label":"Randomization error","detail":"The sample was not randomly selected."},{"id":"c","label":"Response variance","detail":"Individual answers may vary."},{"id":"d","label":"Cluster sampling","detail":"Respondents were not divided into groups."}]'::jsonb,
   'a', null, null,
   'People who never adopted the app are excluded entirely. That is undercoverage: parts of the target population have little or no chance of being sampled.',
   'The core issue is not whether the sample size is large, but who cannot possibly enter it.',
   'Ask who had no opportunity to be included in the sample.', 3),

  ('ch-sampling-4', 'skill-sampling', 'ordering', 4, 'Mastery check',
   'Put the sampling process in the order a careful researcher would complete it.',
   null,
   '[{"id":"sampling-frame","label":"Define the target population and sampling frame"},{"id":"method","label":"Choose a sampling method"},{"id":"collect","label":"Collect responses from selected participants"},{"id":"compare","label":"Compare the sample with the target population"},{"id":"report","label":"Report limitations and uncertainty"}]'::jsonb,
   null, null, '{sampling-frame,method,collect,compare,report}',
   'A defensible sample begins with a clear population and frame, then uses a transparent selection method. Checking representativeness and communicating limitations are part of the result—not optional extras.',
   null,
   'Start by defining who should be represented, not by collecting data.', 4),

  ('ch-data-1', 'skill-data', 'multiple-choice', 1, 'Build the idea',
   'Which dataset has the strongest evidence of a typical study time?',
   null,
   '[{"id":"a","label":"One student who studies 7 hours","detail":"A single observation cannot show a typical value."},{"id":"b","label":"The maximum study time recorded","detail":"The maximum is only one person’s experience."},{"id":"c","label":"The study times of 20 students in the same class","detail":"A group gives useful context for what is typical."},{"id":"d","label":"The minimum study time recorded","detail":"The minimum is only one person’s experience."}]'::jsonb,
   'c', null, null,
   'A distribution built from many comparable observations gives better evidence about what is typical than one extreme value.',
   null,
   'Look for the option that describes a distribution rather than one point.', 2),

  ('ch-data-2', 'skill-data', 'multiple-choice', 2, 'Apply the idea',
   'Five values are 2, 4, 4, 6, and 9. What does the median tell us?',
   null,
   '[{"id":"a","label":"The average of 2 and 9"},{"id":"b","label":"The middle value, 4"},{"id":"c","label":"The average value, 5"},{"id":"d","label":"The most common value, 4"}]'::jsonb,
   'b', null, null,
   'The median is the middle value after ordering. Here the third of five values is 4. The mean is 5, while the mode is also 4 but answers a different question.',
   null,
   'Count to the middle value—there are five observations.', 2),

  ('ch-data-3', 'skill-data', 'short-answer', 3, 'Think it through',
   'A dataset is strongly right-skewed. Which measure is usually the better summary of a typical value?',
   null, null, null, '{median}', null,
   'The median is generally more robust to the long upper tail in a right-skewed distribution, so it often better represents a typical observation.',
   null,
   'Choose the measure that is resistant to extreme values.', 2),

  ('ch-probability-1', 'skill-probability', 'multiple-choice', 1, 'Build the idea',
   'Two fair six-sided dice are rolled. What is the probability their sum is 7?',
   null,
   '[{"id":"a","label":"1/6"},{"id":"b","label":"1/12"},{"id":"c","label":"1/36"},{"id":"d","label":"1/3"}]'::jsonb,
   'a', null, null,
   'There are 36 equally likely ordered outcomes and 6 pairs sum to 7, so the probability is 6/36 = 1/6.',
   null,
   'Count the ordered pairs that sum to 7, then divide by all 36 pairs.', 3),

  ('ch-probability-2', 'skill-probability', 'true-false', 2, 'Check your reasoning',
   'Two events are independent when one event occurs, the probability of the other does not change.',
   null,
   '[{"id":"true","label":"True"},{"id":"false","label":"False"}]'::jsonb,
   'true', null, null,
   'That is the practical meaning of independence: knowing one event gives no new information about the probability of the other.',
   null,
   'Think about whether learning about one event updates the other.', 2),

  ('ch-probability-3', 'skill-probability', 'multiple-choice', 3, 'Apply the idea',
   'A fair coin is flipped three times. What is the probability of exactly two heads?',
   null,
   '[{"id":"a","label":"1/8"},{"id":"b","label":"3/8"},{"id":"c","label":"1/4"},{"id":"d","label":"1/2"}]'::jsonb,
   'b', null, null,
   'There are 8 equally likely sequences. Exactly two heads occurs in HHT, HTH, and THH: 3 out of 8.',
   null,
   'List all eight possible sequences and count the qualifying ones.', 4),

  ('ch-inference-1', 'skill-inference', 'multiple-choice', 1, 'Build the idea',
   'What does a 95% confidence interval estimate?',
   null,
   '[{"id":"a","label":"There is a 95% chance this fixed interval contains the true value","detail":"After the interval is calculated, its parameter value is fixed."},{"id":"b","label":"The method captures the true value in 95% of repeated samples","detail":"This is the long-run coverage interpretation."},{"id":"c","label":"95% of individual observations fall inside the interval"},{"id":"d","label":"The result has a 5% chance of being wrong"}]'::jsonb,
   'b', null, null,
   'A 95% confidence procedure is designed to capture the true parameter in about 95% of repeated samples. It does not assign a 95% probability to the fixed parameter after calculation.',
   'Confidence is about the procedure’s repeated performance, not the chance of one fixed interval.',
   'Imagine repeating the entire sampling and calculation many times.', 3),

  ('ch-regression-1', 'skill-regression', 'multiple-choice', 1, 'Build the idea',
   'In a regression model, what does a residual measure?',
   null,
   '[{"id":"a","label":"The difference between observed and predicted values"},{"id":"b","label":"The total amount of variation in the outcome"},{"id":"c","label":"The correlation between all variables"},{"id":"d","label":"The uncertainty of every prediction"}]'::jsonb,
   'a', null, null,
   'A residual is observed value minus predicted value. It shows the part of an observation the model did not capture.',
   null,
   'Compare the actual point with where the model placed it.', 2)
on conflict (id) do update
  set skill_slug = excluded.skill_slug,
      type = excluded.type,
      difficulty = excluded.difficulty,
      eyebrow = excluded.eyebrow,
      prompt = excluded.prompt,
      context = excluded.context,
      options = excluded.options,
      correct_option_id = excluded.correct_option_id,
      accepted_answers = excluded.accepted_answers,
      correct_order = excluded.correct_order,
      explanation = excluded.explanation,
      misconception = excluded.misconception,
      hint = excluded.hint,
      estimated_minutes = excluded.estimated_minutes;

-- Achievements ----------------------------------------------------------------
insert into public.achievements (slug, name, description, icon, tone, sort_order) values
  ('ach-first-concept', 'First root',
   'Complete a session and explain one new concept.', 'seed', 'green', 1),
  ('ach-correction', 'Curious mind',
   'Correct a misconception with a thoughtful explanation.', 'compass', 'white', 2),
  ('ach-streak-free', 'Steady rhythm',
   'Practice on five different days—without chasing a streak.', 'anchor', 'grey', 3),
  ('ach-independent', 'On your own',
   'Reach independent understanding in three skills.', 'spark', 'green', 4),
  ('ach-depth', 'Deep thinker',
   'Complete five mastery-level challenges.', 'layers', 'white', 5),
  ('ach-path', 'Pathfinder',
   'Master every skill in one learning path.', 'crown', 'grey', 6)
on conflict (slug) do update
  set name = excluded.name,
      description = excluded.description,
      icon = excluded.icon,
      tone = excluded.tone,
      sort_order = excluded.sort_order;

-- =============================================================================
-- 9. Learner-owned materials --------------------------------------------------
-- =============================================================================
-- A learner brings their own material. It is turned into skills and
-- questions that only that learner can see. The tables, the policies and the
-- RPC below are appended here so the file stays pasteable in one go.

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

alter table public.learning_materials  enable row level security;
alter table public.material_skills     enable row level security;
alter table public.material_challenges enable row level security;
alter table public.material_attempts   enable row level security;
alter table public.material_sessions   enable row level security;

drop policy if exists "own rows" on public.learning_materials;
create policy "own rows" on public.learning_materials
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.material_skills;
create policy "own rows" on public.material_skills
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.material_challenges;
create policy "own rows" on public.material_challenges
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.material_attempts;
create policy "own rows" on public.material_attempts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own rows" on public.material_sessions;
create policy "own rows" on public.material_sessions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.learning_materials  to authenticated;
grant select, insert, update, delete on public.material_skills     to authenticated;
grant select, insert, update, delete on public.material_challenges to authenticated;
grant select, insert, update, delete on public.material_attempts   to authenticated;
grant select, insert, update, delete on public.material_sessions   to authenticated;

grant select, insert, update, delete on public.learning_materials  to service_role;
grant select, insert, update, delete on public.material_skills     to service_role;
grant select, insert, update, delete on public.material_challenges to service_role;
grant select, insert, update, delete on public.material_attempts   to service_role;
grant select, insert, update, delete on public.material_sessions   to service_role;

-- Commits a finished session on a learner-owned material. Idempotent per
-- session id and safe against retries.
create or replace function public.complete_material_session(
  p_session_id       uuid,
  p_material_id      uuid,
  p_skill_id         uuid,
  p_duration_minutes integer,
  p_attempts         jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid          uuid := auth.uid();
  v_mastery      numeric := 0;
  v_confidence   numeric := 0;
  v_previous     numeric := 0;
  v_count        integer := 0;
  v_elem         jsonb;
  v_difficulty   integer;
  v_correct      boolean;
  v_hints        integer;
  v_seconds      integer;
  v_weight       numeric;
  v_hint_penalty numeric;
  v_hesitation   numeric;
  v_raw          numeric;
  v_learning_rate numeric;
  v_score        numeric;
  v_challenge    uuid;
  v_recorded     uuid;
  v_material_title text;
  v_skill_title  text;
  v_prev_stage   text;
  v_next_stage   text;
  v_delta        integer;
begin
  if v_uid is null then
    raise exception 'Sign in required.' using errcode = '28000';
  end if;

  select m.title, ms.title
    into v_material_title, v_skill_title
    from public.learning_materials m
    join public.material_skills ms on ms.material_id = m.id
   where m.id = p_material_id and ms.id = p_skill_id and m.user_id = v_uid;

  if v_material_title is null then
    raise exception 'Unknown material.' using errcode = '22023';
  end if;

  select mastery, confidence
    into v_mastery, v_confidence
    from public.material_skills
   where id = p_skill_id and material_id = p_material_id and user_id = v_uid;

  if not found then
    raise exception 'Unknown skill.' using errcode = '22023';
  end if;

  v_previous := v_mastery;
  v_prev_stage := app_private.stage_for_mastery(round(v_previous));

  -- A session id can only ever be committed once: retries are no-ops.
  insert into public.material_sessions (
    id, user_id, material_id, skill_id, duration_minutes, attempt_count
  ) values (
    p_session_id, v_uid, p_material_id, p_skill_id,
    greatest(0, least(180, coalesce(p_duration_minutes, 0))),
    case
      when jsonb_typeof(coalesce(p_attempts, '[]'::jsonb)) = 'array'
        then jsonb_array_length(p_attempts)
      else 0
    end
  )
  on conflict (id) do nothing
  returning id into v_recorded;

  if v_recorded is null then
    return jsonb_build_object(
      'recorded', false,
      'reason', 'session-already-saved',
      'mastery', v_mastery,
      'previousMastery', v_previous,
      'attempts', (select attempts from public.material_skills where id = p_skill_id)
    );
  end if;

  for v_elem in
    select t.elem
      from jsonb_array_elements(coalesce(p_attempts, '[]'::jsonb))
           with ordinality as t(elem, ord)
     order by t.ord
  loop
    select mc.id into v_challenge
      from public.material_challenges mc
     where mc.user_id = v_uid
       and mc.id::text = v_elem->>'challengeId';

    if v_challenge is null then
      continue;
    end if;

    v_count := v_count + 1;

    v_difficulty := least(4, greatest(1, coalesce((v_elem->>'difficulty')::integer, 1)));
    v_correct    := coalesce((v_elem->>'correct')::boolean, false);
    v_hints      := least(10, greatest(0, coalesce((v_elem->>'hintsUsed')::integer, 0)));
    v_seconds    := least(7200, greatest(0, coalesce((v_elem->>'timeSpentSeconds')::integer, 0)));

    v_weight       := 0.62 + v_difficulty * 0.06;
    v_hint_penalty := least(0.2, v_hints * 0.07);

    if v_seconds > 90 then
      v_hesitation := 0.1;
    elsif v_seconds > 45 then
      v_hesitation := 0.04;
    else
      v_hesitation := 0;
    end if;

    if v_correct then
      v_raw := v_weight - v_hint_penalty - v_hesitation;
    else
      v_raw := -0.14;
    end if;

    v_learning_rate := 0.14 + (1 - v_confidence) * 0.16;
    v_score := least(0.22, greatest(-0.22, v_raw * v_learning_rate));

    v_mastery    := least(100, greatest(0, v_mastery + v_score * 100));
    v_confidence := least(1, greatest(0,
      v_confidence
      + (case when v_correct then 0.1 else 0.045 end)
      - (case when v_hints > 0 then 0.025 else 0 end)));

    insert into public.material_attempts (
      user_id, challenge_id, skill_id, material_id, session_id, difficulty,
      is_correct, response, time_spent_seconds, hints_used, attempted_at
    ) values (
      v_uid, v_challenge, p_skill_id, p_material_id, p_session_id, v_difficulty,
      v_correct, coalesce(v_elem->'response', 'null'::jsonb), v_seconds, v_hints, now()
    )
    on conflict (user_id, challenge_id) do update
      set session_id         = excluded.session_id,
          difficulty         = excluded.difficulty,
          is_correct         = excluded.is_correct,
          response           = excluded.response,
          time_spent_seconds = excluded.time_spent_seconds,
          hints_used         = excluded.hints_used,
          attempted_at       = excluded.attempted_at;
  end loop;

  v_mastery    := round(v_mastery);
  v_confidence := round(v_confidence * 100) / 100;
  v_next_stage := app_private.stage_for_mastery(v_mastery);
  v_delta      := v_mastery::integer - v_previous::integer;

  if v_count > 0 then
    update public.material_skills
       set mastery           = v_mastery,
           confidence        = v_confidence,
           attempts          = public.material_skills.attempts + v_count,
           last_practiced_at = now(),
           updated_at        = now()
     where id = p_skill_id and user_id = v_uid;
  end if;

  update public.material_sessions
     set mastery_delta = v_delta
   where id = p_session_id and user_id = v_uid;

  -- Gentle goal progress: minutes and sessions count, nothing is penalised.
  update public.learning_goals g
     set current_value = s.next_value,
         completed = s.next_value >= g.target_value
    from (
      select id,
             case
               when current_value >= target_value then current_value
               when unit = 'minutes' then least(current_value + p_duration_minutes, 1000)
               when unit = 'sessions' then least(current_value + 1, 1000)
               else current_value
             end as next_value
        from public.learning_goals
       where user_id = v_uid
         and unit in ('minutes', 'sessions')
    ) s
   where g.id = s.id
     and g.user_id = v_uid;

  insert into public.activity_events (user_id, kind, title, detail, skill_slug)
  values (
    v_uid,
    'session',
    'Session completed on your own material',
    'Your understanding of ' || coalesce(nullif(v_skill_title, ''), 'this idea')
      || ' became more reliable.',
    null
  );

  if v_next_stage <> v_prev_stage then
    insert into public.activity_events (user_id, kind, title, detail, skill_slug)
    values (
      v_uid,
      'milestone',
      'A new stage: ' || initcap(v_next_stage),
      coalesce(v_skill_title, 'This idea') || ' moved from ' || v_prev_stage
        || ' to ' || v_next_stage || '.',
      null
    );
  end if;

  return jsonb_build_object(
    'recorded', true,
    'sessionId', p_session_id,
    'materialId', p_material_id,
    'skillId', p_skill_id,
    'mastery', v_mastery,
    'previousMastery', v_previous,
    'confidence', v_confidence,
    'attempts', v_count,
    'stage', v_next_stage,
    'stageChanged', v_next_stage <> v_prev_stage
  );
end;
$$;

revoke execute on function public.complete_material_session(
  uuid, uuid, uuid, integer, jsonb
) from public, anon;
grant execute on function public.complete_material_session(
  uuid, uuid, uuid, integer, jsonb
) to authenticated, service_role;

-- The dashboard counts both catalogue sessions and sessions on learner-owned
-- material, so weekly minutes, personal bests and milestones stay truthful.
create or replace function public.nook_dashboard_stats()
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  with me as (
    select auth.uid() as uid
  ),
  all_sessions as (
    select s.user_id, s.created_at, s.duration_minutes, s.mastery_delta
      from public.learning_sessions s
    union all
    select s.user_id, s.created_at, s.duration_minutes, s.mastery_delta
      from public.material_sessions s
  ),
  skill_rows as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', p.skill_slug,
          'mastery', p.mastery,
          'confidence', p.confidence,
          'attempts', p.attempts,
          'lastPracticedAt', p.last_practiced_at
        )
        order by p.skill_slug
      ),
      '[]'::jsonb
    ) as value
    from public.user_skill_progress p
    join me on p.user_id = me.uid
  ),
  days as (
    select generate_series(
      (current_date - 6)::timestamp,
      current_date::timestamp,
      interval '1 day'
    )::date as day
  ),
  week as (
    select d.day,
           coalesce(sum(s.duration_minutes), 0) as minutes,
           coalesce(sum(s.mastery_delta), 0)    as mastery_delta,
           count(s.created_at)                  as sessions
      from days d
      left join all_sessions s
        on s.user_id = (select uid from me)
       and s.created_at >= d.day
       and s.created_at < d.day + 1
     group by d.day
     order by d.day
  ),
  week_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'day', case extract(dow from w.day)::int
                   when 0 then 'Sun' when 1 then 'Mon' when 2 then 'Tue'
                   when 3 then 'Wed' when 4 then 'Thu' when 5 then 'Fri'
                   else 'Sat' end,
          'date', w.day,
          'minutes', w.minutes,
          'masteryDelta', w.mastery_delta,
          'sessions', w.sessions,
          'isToday', w.day = current_date
        )
        order by w.day
      ),
      '[]'::jsonb
    ) as value
    from week w
  ),
  best as (
    select s.duration_minutes, s.created_at
      from all_sessions s
      join me on s.user_id = me.uid
     order by s.duration_minutes desc, s.created_at desc
     limit 1
  ),
  path_next as (
    -- Where each learner should continue: the first skill of the path they
    -- have not mastered yet. This is per learner, never shared.
    select lp.slug as path_slug,
           (
             select s2.slug
               from public.skills s2
               left join public.user_skill_progress p2
                 on p2.skill_slug = s2.slug and p2.user_id = me.uid
              where s2.path_slug = lp.slug
                and coalesce(p2.mastery, 0) < 90
              order by s2.order_index
              limit 1
           ) as next_skill,
           (
             select s3.slug
               from public.skills s3
              where s3.path_slug = lp.slug
              order by s3.order_index
              limit 1
           ) as first_skill
      from public.learning_paths lp
      cross join me
  ),
  paths_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', path_slug,
          'nextSkill', coalesce(next_skill, first_skill)
        )
        order by path_slug
      ),
      '[]'::jsonb
    ) as value
    from path_next
  ),
  evidence as (
    select
      (select count(*) from all_sessions s where s.user_id = me.uid) as sessions,
      (select count(distinct s.created_at::date)
         from all_sessions s where s.user_id = me.uid)              as active_days,
      (select count(*) from public.learning_attempts a
         where a.user_id = me.uid and a.corrected)                 as corrections,
      (select count(*) from public.learning_attempts a
         where a.user_id = me.uid and a.is_correct and a.difficulty = 4)
      + (select count(*) from public.material_attempts a
         where a.user_id = me.uid and a.is_correct and a.difficulty = 4) as depth,
      (select count(*) from public.user_skill_progress p
         where p.user_id = me.uid and p.mastery >= 50)
      + (select count(*) from public.material_skills m
         where m.user_id = me.uid and m.mastery >= 50)             as independent
      from me
  ),
  path_scores as (
    select s.path_slug as group_key,
           count(s.slug) as total,
           count(s.slug) filter (where coalesce(p.mastery, 0) >= 90) as mastered
      from public.skills s
      join public.learning_paths lp on lp.slug = s.path_slug
      cross join me
      left join public.user_skill_progress p
        on p.skill_slug = s.slug and p.user_id = me.uid
     group by s.path_slug
    union all
    select m.material_id::text as group_key,
           count(m.id) as total,
           count(m.id) filter (where m.mastery >= 90) as mastered
      from public.material_skills m
      cross join me
     where m.user_id = me.uid
     group by m.material_id
  ),
  achievement_rows as (
    select a.slug,
           case a.slug
             when 'ach-first-concept' then least(1.0, e.sessions::numeric)
             when 'ach-correction'    then least(1.0, e.corrections::numeric)
             when 'ach-streak-free'   then least(1.0, e.active_days::numeric / 5.0)
             when 'ach-independent'   then least(1.0, e.independent::numeric / 3.0)
             when 'ach-depth'         then least(1.0, e.depth::numeric / 5.0)
             when 'ach-path'          then least(1.0, coalesce(
                     (select max(mastered::numeric / nullif(total, 0)) from path_scores), 0))
             else 0.0
           end as progress,
           ua.earned_at
      from public.achievements a
      cross join evidence e
      cross join me
      left join public.user_achievements ua
        on ua.achievement_id = a.slug and ua.user_id = me.uid
  ),
  achievement_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'slug', r.slug,
          'progress', round(r.progress, 4),
          'earned', r.earned_at is not null or r.progress >= 1,
          'earnedAt', r.earned_at
        )
        order by r.slug
      ),
      '[]'::jsonb
    ) as value
    from achievement_rows r
  )
  select jsonb_build_object(
    'skills', (select value from skill_rows),
    'paths', (select value from paths_json),
    'weekly', (select value from week_json),
    'personalBest', coalesce(
      (select jsonb_build_object(
         'label', 'Longest focused session',
         'value', b.duration_minutes || ' min',
         'detail', 'Your deepest session so far, on ' ||
                   case extract(dow from b.created_at::date)::int
                     when 0 then 'Sunday'    when 1 then 'Monday'
                     when 2 then 'Tuesday'   when 3 then 'Wednesday'
                     when 4 then 'Thursday'  when 5 then 'Friday'
                     else 'Saturday' end || '.'
         )
         from best b),
      jsonb_build_object(
         'label', 'Longest focused session',
         'value', '—',
         'detail', 'Finish a session to set your first benchmark.')
    ),
    'achievements', (select value from achievement_json)
  );
$$;

revoke execute on function public.nook_dashboard_stats() from public, anon;
grant execute on function public.nook_dashboard_stats() to authenticated, service_role;
