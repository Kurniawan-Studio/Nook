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
