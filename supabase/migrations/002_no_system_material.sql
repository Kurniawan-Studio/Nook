-- Removes every piece of material the system used to ship ------------------------
-- NOOK has no bundled course, template or sample material. Everything a learner
-- practises comes from their own material, so the shared catalogue is emptied
-- here. Learner-owned material (learning_materials, material_skills,
-- material_challenges, material_attempts, material_sessions) is untouched.

-- The catalogue is shared, so removing it also removes catalogue progress.
-- Every reference below cascades, so nothing is left half-deleted.
delete from public.challenges;
delete from public.skills;
delete from public.learning_paths;

-- Milestones are not material: they stay, they simply count the learner's own
-- material from now on.
update public.achievements
   set description = case slug
     when 'ach-first-concept' then 'Complete a session on your own material.'
     when 'ach-independent'   then 'Reach independent understanding in three of your own concepts.'
     when 'ach-path'          then 'Master every concept in one of your own materials.'
     else description
   end
 where slug in ('ach-first-concept', 'ach-independent', 'ach-path');
