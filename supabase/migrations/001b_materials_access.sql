-- STEP 2 of 4 - access rules: each learner only sees their own material.
-- Paste this whole file into the SQL editor and press Run.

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
