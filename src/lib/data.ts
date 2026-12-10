import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { defaultPreferences, demoAchievements, demoDashboard, demoPaths } from "@/lib/demo-data";
import { STAGE_LABELS, stageForMastery } from "@/lib/learning-engine";
import type {
  Achievement,
  DashboardData,
  LearningGoal,
  LearningPath,
  Skill,
  UserPreferences,
} from "@/lib/types";

type SkillRow = {
  id: string;
  slug: string;
  path_id: string;
  title: string;
  description: string;
  mastery: number;
  confidence: number;
  attempts: number;
  order_index: number;
  last_practiced_at: string | null;
  prerequisite_skill_slug: string | null;
  next_skill_slug: string | null;
};

type GoalRow = {
  id: string;
  title: string;
  target_value: number;
  current_value: number;
  unit: "minutes" | "skills" | "sessions";
  cadence: "daily" | "weekdays" | "weekly" | "flexible";
  completed: boolean;
};

export const loadDashboardData = cache(async (): Promise<DashboardData> => {
  if (!isSupabaseConfigured()) return demoDashboard;
  const user = await getCurrentUser();
  if (!user) return demoDashboard;

  const supabase = await createClient();
  const [pathsResult, goalsResult, achievementsResult, eventsResult] = await Promise.all([
    supabase.from("learning_paths").select("*, skills(*)"),
    supabase.from("learning_goals").select("*"),
    supabase.from("user_achievements").select("*, achievements(*)"),
    supabase.from("activity_events").select("*").order("created_at", { ascending: false }).limit(8),
  ]);

  if (pathsResult.error || !pathsResult.data?.length) return demoDashboard;

  const paths: LearningPath[] = pathsResult.data.map((path) => {
    const icon = ["chart", "atom", "layers", "code"].includes(path.icon)
      ? (path.icon as LearningPath["icon"])
      : "chart";
    const color = ["forest", "sage", "sand", "slate"].includes(path.color)
      ? (path.color as LearningPath["color"])
      : "forest";
    const skills = ((path.skills as SkillRow[] | undefined) ?? [])
      .sort((a, b) => a.order_index - b.order_index)
      .map((skill): Skill => ({
        id: skill.slug,
        title: skill.title,
        shortTitle: skill.title.split(" ").slice(0, 2).join(" "),
        description: skill.description,
        mastery: Math.round(skill.mastery),
        confidence: Number(skill.confidence),
        stage: stageForMastery(skill.mastery),
        attempts: skill.attempts,
        lastPracticed: skill.last_practiced_at ?? "",
        prerequisites: skill.prerequisite_skill_slug ? [skill.prerequisite_skill_slug] : [],
        nextSkillId: skill.next_skill_slug ?? undefined,
      }));

    return {
      id: path.slug,
      slug: path.slug,
      title: path.title,
      shortTitle: path.title.split(" ").slice(0, 2).join(" "),
      description: path.description,
      category: path.category,
      icon,
      color,
      progress: skills.length
        ? Math.round(skills.reduce((sum, skill) => sum + skill.mastery, 0) / skills.length)
        : 0,
      mastery: skills.length
        ? Math.round(skills.reduce((sum, skill) => sum + skill.mastery, 0) / skills.length)
        : 0,
      estimatedMinutes: path.estimated_minutes ?? 15,
      nextSkillId: path.next_skill_slug ?? skills[0]?.id ?? "",
      skills,
    };
  });

  const goals: LearningGoal[] = (goalsResult.data ?? []).map((goal: GoalRow) => ({
    id: goal.id,
    title: goal.title,
    target: goal.target_value,
    current: goal.current_value,
    unit: goal.unit,
    cadence: goal.cadence,
    completed: goal.completed,
  }));

  const achievements: Achievement[] = demoAchievements.map((achievement) => {
    const row = (achievementsResult.data ?? []).find(
      (item: { achievement_id?: string; achievements?: { slug?: string } }) =>
        item.achievements?.slug === achievement.id,
    );
    return row ? { ...achievement, earned: true } : achievement;
  });

  const events = (eventsResult.data ?? []).map((event: Record<string, unknown>) => ({
    id: String(event.id),
    kind: (event.kind as DashboardData["recentEvents"][number]["kind"]) ?? "session",
    title: String(event.title ?? "Learning update"),
    detail: String(event.detail ?? ""),
    timestamp: String(event.created_at ?? new Date().toISOString()),
    skillId: event.skill_slug ? String(event.skill_slug) : undefined,
  }));

  return {
    ...demoDashboard,
    paths: paths.length ? paths : demoPaths,
    goals,
    achievements,
    recentEvents: events.length ? events : demoDashboard.recentEvents,
  };
});

export const loadUserPreferences = cache(async () => {
  const defaults = defaultPreferences;
  if (!isSupabaseConfigured()) return defaults;
  const user = await getCurrentUser();
  if (!user) return defaults;

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data) return defaults;

  return {
    ...defaults,
    displayName: (data.display_name as string | null) ?? defaults.displayName,
    sessionLength:
      (data.session_length_minutes as UserPreferences["sessionLength"] | null) ??
      defaults.sessionLength,
    difficultyMode: (data.difficulty_mode as UserPreferences["difficultyMode"] | null) ?? defaults.difficultyMode,
    pace: (data.pace as UserPreferences["pace"] | null) ?? defaults.pace,
    breakEvery:
      (data.break_every_minutes as UserPreferences["breakEvery"] | null) ??
      defaults.breakEvery,
    reducedMotion: (data.reduced_motion as boolean | null) ?? defaults.reducedMotion,
    soundEffects: (data.sound_effects as boolean | null) ?? defaults.soundEffects,
    reminders: (data.reminders_enabled as boolean | null) ?? defaults.reminders,
    reminderTime: (data.reminder_time as string | null) ?? defaults.reminderTime,
    learningGoal: (data.learning_goal as string | null) ?? defaults.learningGoal,
    weeklyDays: (data.weekly_days as number[] | null) ?? defaults.weeklyDays,
  } satisfies UserPreferences;
});

export async function loadProgressSnapshot() {
  const data = await loadDashboardData();
  const skills = data.paths.flatMap((path) => path.skills);
  return {
    averageMastery: Math.round(
      skills.reduce((sum, skill) => sum + skill.mastery, 0) / Math.max(1, skills.length),
    ),
    independentSkills: skills.filter((skill) => skill.mastery >= 50).length,
    totalSkills: skills.length,
    weeklyMinutes: data.weeklyActivity.reduce((sum, day) => sum + day.minutes, 0),
    paths: data.paths.map((path) => ({
      id: path.id,
      slug: path.slug,
      title: path.title,
      mastery: path.mastery,
      progress: path.progress,
      nextSkillId: path.nextSkillId,
    })),
    stages: STAGE_LABELS,
  };
}
