import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { defaultPreferences, demoAchievements, demoDashboard } from "@/lib/demo-data";
import { STAGE_LABELS, stageForMastery } from "@/lib/learning-engine";
import type {
  Achievement,
  Challenge,
  ChallengeOption,
  DashboardData,
  Difficulty,
  LearningGoal,
  LearningPath,
  Skill,
  UserPreferences,
  WeeklyActivity,
} from "@/lib/types";

type SkillRow = {
  slug: string;
  path_slug: string;
  title: string;
  description: string;
  order_index: number;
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

type AchievementRow = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  tone: string;
};

type StatsPayload = {
  skills?: Array<{
    slug: string;
    mastery: number;
    confidence: number;
    attempts: number;
    lastPracticedAt: string | null;
  }>;
  weekly?: Array<{
    day: string;
    date: string;
    minutes: number;
    masteryDelta: number;
    sessions: number;
    isToday: boolean;
  }>;
  personalBest?: { label: string; value: string; detail: string };
  achievements?: Array<{
    slug: string;
    progress: number;
    earned: boolean;
    earnedAt: string | null;
  }>;
  paths?: Array<{ slug: string; nextSkill: string | null }>;
};

const EMPTY_PERSONAL_BEST = {
  label: "Longest focused session",
  value: "—",
  detail: "Finish a session to set your first benchmark.",
};

const CHALLENGE_TYPES = ["multiple-choice", "true-false", "ordering", "short-answer"] as const;

type ChallengeRow = {
  id: string;
  skill_slug: string;
  type: string;
  difficulty: number;
  eyebrow: string;
  prompt: string;
  context: string | null;
  options: unknown;
  correct_option_id: string | null;
  accepted_answers: string[] | null;
  correct_order: string[] | null;
  explanation: string;
  misconception: string | null;
  hint: string;
  estimated_minutes: number;
};

/** "Sampling & Bias" reads better as "Sampling Bias" than as "Sampling &". */
function shortTitle(title: string) {
  return title
    .split(" ")
    .filter((word) => word !== "&")
    .slice(0, 2)
    .join(" ");
}

/** A calm, honest zero-week for accounts that have not practised yet. */
function emptyWeek(): WeeklyActivity[] {
  const days: WeeklyActivity[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    days.push({
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
      minutes: 0,
      masteryDelta: 0,
      sessions: 0,
      isToday: offset === 0,
    });
  }
  return days;
}

function toChallenge(row: ChallengeRow): Challenge | null {
  if (!CHALLENGE_TYPES.includes(row.type as (typeof CHALLENGE_TYPES)[number])) return null;
  const options = Array.isArray(row.options)
    ? (row.options as ChallengeOption[]).filter(
        (option) => option && typeof option.id === "string" && typeof option.label === "string",
      )
    : undefined;

  return {
    id: row.id,
    skillId: row.skill_slug,
    type: row.type as Challenge["type"],
    difficulty: Math.min(4, Math.max(1, Number(row.difficulty))) as Difficulty,
    eyebrow: row.eyebrow,
    prompt: row.prompt,
    context: row.context ?? undefined,
    options: options?.length ? options : undefined,
    correctOptionId: row.correct_option_id ?? undefined,
    acceptedAnswers: row.accepted_answers ?? undefined,
    correctOrder: row.correct_order ?? undefined,
    explanation: row.explanation,
    misconception: row.misconception ?? undefined,
    hint: row.hint,
    estimatedMinutes: Number(row.estimated_minutes ?? 2),
  };
}

export const loadDashboardData = cache(async (): Promise<DashboardData> => {
  if (!isSupabaseConfigured()) return demoDashboard;
  const user = await getCurrentUser();
  if (!user) return demoDashboard;

  const supabase = await createClient();
  const [pathsResult, goalsResult, eventsResult, catalogResult, statsResult] = await Promise.all([
    // The FK is named explicitly so the embed keeps working even if another
    // relationship between paths and skills is added later.
    supabase.from("learning_paths").select("*, skills!skills_path_slug_fkey(*)"),
    supabase.from("learning_goals").select("*"),
    supabase
      .from("activity_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("achievements").select("*").order("sort_order", { ascending: true }),
    supabase.rpc("nook_dashboard_stats"),
  ]);

  if (pathsResult.error || !pathsResult.data?.length) return demoDashboard;

  const stats = (statsResult.data ?? {}) as StatsPayload;
  const progressBySkill = new Map((stats.skills ?? []).map((row) => [row.slug, row]));
  const nextSkillByPath = new Map((stats.paths ?? []).map((row) => [row.slug, row.nextSkill]));

  const paths: LearningPath[] = pathsResult.data.map((path) => {
    const icon = ["chart", "atom", "layers", "code"].includes(path.icon)
      ? (path.icon as LearningPath["icon"])
      : "chart";
    const color = ["forest", "sage", "sand", "slate"].includes(path.color)
      ? (path.color as LearningPath["color"])
      : "forest";

    const skills = ((path.skills as SkillRow[] | undefined) ?? [])
      .sort((a, b) => a.order_index - b.order_index)
      .map((skill): Skill => {
        const progress = progressBySkill.get(skill.slug);
        const mastery = Math.round(Number(progress?.mastery ?? 0));
        return {
          id: skill.slug,
          title: skill.title,
          shortTitle: shortTitle(skill.title),
          description: skill.description,
          mastery,
          confidence: Number(progress?.confidence ?? 0),
          stage: stageForMastery(mastery),
          attempts: Number(progress?.attempts ?? 0),
          lastPracticed: progress?.lastPracticedAt ?? "",
          prerequisites: skill.prerequisite_skill_slug ? [skill.prerequisite_skill_slug] : [],
          nextSkillId: skill.next_skill_slug ?? undefined,
        };
      });

    const average = skills.length
      ? Math.round(skills.reduce((sum, skill) => sum + skill.mastery, 0) / skills.length)
      : 0;

    return {
      id: path.slug,
      slug: path.slug,
      title: path.title,
      shortTitle: shortTitle(path.title),
      description: path.description,
      category: path.category,
      icon,
      color,
      progress: average,
      mastery: average,
      estimatedMinutes: path.estimated_minutes ?? 15,
      nextSkillId:
        nextSkillByPath.get(path.slug) ?? path.next_skill_slug ?? skills[0]?.id ?? "",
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

  const statsByAchievement = new Map((stats.achievements ?? []).map((row) => [row.slug, row]));
  const catalog: AchievementRow[] =
    catalogResult.data?.length
      ? (catalogResult.data as AchievementRow[])
      : demoAchievements.map((achievement) => ({
          slug: achievement.id,
          name: achievement.name,
          description: achievement.description,
          icon: achievement.icon,
          tone: achievement.tone,
        }));

  const achievements: Achievement[] = catalog.map((row) => {
    const stat = statsByAchievement.get(row.slug);
    return {
      id: row.slug,
      name: row.name,
      description: row.description,
      icon: (["seed", "compass", "spark", "layers", "anchor", "crown"].includes(row.icon)
        ? row.icon
        : "seed") as Achievement["icon"],
      tone: (["green", "white", "grey"].includes(row.tone) ? row.tone : "green") as Achievement["tone"],
      earned: Boolean(stat?.earned),
      earnedAt: stat?.earnedAt ?? undefined,
      progress: Math.max(0, Math.min(1, Number(stat?.progress ?? 0))),
    };
  });

  const events = (eventsResult.data ?? []).map((event: Record<string, unknown>) => ({
    id: String(event.id),
    kind: (event.kind as DashboardData["recentEvents"][number]["kind"]) ?? "session",
    title: String(event.title ?? "Learning update"),
    detail: String(event.detail ?? ""),
    timestamp: String(event.created_at ?? new Date().toISOString()),
    skillId: event.skill_slug ? String(event.skill_slug) : undefined,
  }));

  const weekly = (stats.weekly ?? []).map(
    (day): WeeklyActivity => ({
      day: day.day,
      minutes: Number(day.minutes ?? 0),
      masteryDelta: Number(day.masteryDelta ?? 0),
      sessions: Number(day.sessions ?? 0),
      isToday: Boolean(day.isToday),
    }),
  );

  return {
    paths,
    goals,
    achievements,
    weeklyActivity: weekly.length ? weekly : emptyWeek(),
    recentEvents: events,
    personalBest: stats.personalBest ?? EMPTY_PERSONAL_BEST,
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

/**
 * The challenge bank lives in Supabase so the catalog can grow without a
 * deploy. The guided demo keeps using its bundled copy.
 */
export const loadSkillChallenges = cache(async (skillSlug: string): Promise<Challenge[]> => {
  if (!isSupabaseConfigured() || !skillSlug) return [];
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("challenges")
    .select("*")
    .eq("skill_slug", skillSlug)
    .order("difficulty", { ascending: true });

  if (!data?.length) return [];
  return (data as ChallengeRow[])
    .map(toChallenge)
    .filter((challenge): challenge is Challenge => challenge !== null);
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
