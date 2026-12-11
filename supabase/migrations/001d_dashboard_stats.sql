-- STEP 4 of 4 - dashboard counts catalogue sessions and material sessions together.
-- Paste this whole file into the SQL editor and press Run.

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
