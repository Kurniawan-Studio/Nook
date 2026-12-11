-- STEP 3 of 4 - commits a finished session on learner-owned material.
-- Paste this whole file into the SQL editor and press Run.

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
