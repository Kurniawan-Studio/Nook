import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { EMPTY_PERSONAL_BEST, emptyDashboard, emptyWeek } from "@/lib/empty-state";
import { defaultPreferences } from "@/lib/preferences";
import { STAGE_LABELS } from "@/lib/learning-engine";
import { usernameFromEmail } from "@/lib/identity";
import type {
  Achievement,
  Challenge,
  ChallengeOption,
  DashboardData,
  Difficulty,
  LearningGoal,
  LearningMaterial,
  MaterialSkillContext,
  UserPreferences,
  WeeklyActivity,
} from "@/lib/types";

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
};

const CHALLENGE_TYPES = ["multiple-choice", "true-false", "ordering", "short-answer"] as const;

/**
 * The learner's own materials: the title they gave, the text they pasted,
 * and the skills that were built from it.
 */
export const loadUserMaterials = cache(async (): Promise<LearningMaterial[]> => {
  if (!isSupabaseConfigured()) return [];
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("learning_materials")
    .select("*, material_skills(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  return (data ?? []).map((row: Record<string, unknown>) => {
    const skills = ((row.material_skills as MaterialSkillRow[] | undefined) ?? [])
      .sort((a, b) => a.order_index - b.order_index)
      .map((skill) => ({
        id: skill.id,
        slug: skill.slug,
        title: skill.title,
        summary: skill.summary,
        orderIndex: skill.order_index,
        mastery: Math.round(Number(skill.mastery ?? 0)),
        confidence: Number(skill.confidence ?? 0),
        attempts: Number(skill.attempts ?? 0),
        lastPracticed: skill.last_practiced_at ?? "",
      }));

    return {
      id: String(row.id),
      title: String(row.title ?? ""),
      body: String(row.body ?? ""),
      source: (row.source === "topic" ? "topic" : "text") as "text" | "topic",
      status: (["pending", "ready", "failed"].includes(String(row.status))
        ? row.status
        : "pending") as LearningMaterial["status"],
      note: row.note ? String(row.note) : undefined,
      createdAt: String(row.created_at ?? ""),
      skills,
    };
  });
});

type MaterialSkillRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  order_index: number;
  mastery: number;
  confidence: number;
  attempts: number;
  last_practiced_at: string | null;
};

/** Questions for one skill inside a learner-owned material. */
export const loadMaterialChallenges = cache(
  async (skillId: string): Promise<Challenge[]> => {
    if (!isSupabaseConfigured() || !skillId) return [];
    const user = await getCurrentUser();
    if (!user) return [];

    const supabase = await createClient();
    const { data } = await supabase
      .from("material_challenges")
      .select("*")
      .eq("skill_id", skillId)
      .eq("user_id", user.id)
      .order("difficulty", { ascending: true });

    return (data ?? [])
      .map((row: Record<string, unknown>) => {
        const options = Array.isArray(row.options)
          ? (row.options as ChallengeOption[]).filter(
              (option) => option && typeof option.id === "string" && typeof option.label === "string",
            )
          : undefined;

        return {
          id: String(row.id),
          skillId,
          type: String(row.type) as Challenge["type"],
          difficulty: Math.min(4, Math.max(1, Number(row.difficulty))) as Difficulty,
          eyebrow: "",
          prompt: String(row.prompt ?? ""),
          options: options?.length ? options : undefined,
          correctOptionId: row.correct_option_id ? String(row.correct_option_id) : undefined,
          acceptedAnswers: Array.isArray(row.accepted_answers)
            ? (row.accepted_answers as string[])
            : undefined,
          correctOrder: Array.isArray(row.correct_order)
            ? (row.correct_order as string[])
            : undefined,
          explanation: String(row.explanation ?? ""),
          hint: String(row.hint ?? ""),
          estimatedMinutes: 3,
        } satisfies Challenge;
      })
      .filter((challenge) => CHALLENGE_TYPES.includes(challenge.type));
  },
);

/** One skill inside a learner-owned material, with enough context to run it. */
export const loadMaterialSkill = cache(
  async (skillId: string): Promise<MaterialSkillContext | null> => {
    if (!isSupabaseConfigured() || !skillId) return null;
    const user = await getCurrentUser();
    if (!user) return null;

    const supabase = await createClient();
    const { data } = await supabase
      .from("material_skills")
      .select("*, learning_materials!inner(id, title, body)")
      .eq("id", skillId)
      .eq("user_id", user.id)
      .maybeSingle();

    const row = data as Record<string, unknown> | null;
    if (!row) return null;

    const material = (row.learning_materials as { id: string; title: string; body: string } | undefined) ?? null;
    if (!material) return null;

    const { data: siblings } = await supabase
      .from("material_skills")
      .select("id, title, order_index, mastery")
      .eq("material_id", material.id)
      .eq("user_id", user.id)
      .order("order_index", { ascending: true });

    const list = (siblings ?? []) as Array<{
      id: string;
      title: string;
      order_index: number;
      mastery: number;
    }>;
    const current = list.findIndex((item) => item.id === skillId);
    const next = list.find(
      (item, index) => index > current && Number(item.mastery ?? 0) < 90,
    );

    return {
      materialId: material.id,
      materialTitle: material.title,
      materialBody: material.body ?? "",
      skill: {
        id: skillId,
        slug: String(row.slug ?? ""),
        title: String(row.title ?? ""),
        summary: String(row.summary ?? ""),
        orderIndex: Number(row.order_index ?? 0),
        mastery: Math.round(Number(row.mastery ?? 0)),
        confidence: Number(row.confidence ?? 0),
        attempts: Number(row.attempts ?? 0),
        lastPracticed: String(row.last_practiced_at ?? ""),
      },
      nextSkill: next ? { id: next.id, title: next.title } : null,
    };
  },
);

export const loadDashboardData = cache(async (): Promise<DashboardData> => {
  if (!isSupabaseConfigured()) return emptyDashboard;
  const user = await getCurrentUser();
  if (!user) return emptyDashboard;

  const supabase = await createClient();
  // There is no shared catalogue to read any more: every number below comes
  // from the learner's own material and the sessions they finished on it.
  const [goalsResult, eventsResult, catalogResult, statsResult] = await Promise.all([
    supabase.from("learning_goals").select("*").eq("user_id", user.id),
    supabase
      .from("activity_events")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("achievements").select("*").order("sort_order", { ascending: true }),
    supabase.rpc("nook_dashboard_stats"),
  ]);

  const stats = (statsResult.data ?? {}) as StatsPayload;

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
  const catalog: AchievementRow[] = (catalogResult.data ?? []) as AchievementRow[];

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

  // The learner's own name is the only identity shown anywhere.
  const fallbackName =
    (typeof user.user_metadata?.username === "string" && user.user_metadata.username) ||
    usernameFromEmail(user.email) ||
    "";

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data) return { ...defaults, displayName: fallbackName };

  return {
    ...defaults,
    displayName: (data.display_name as string | null) ?? fallbackName,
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
 * A snapshot of the learner's own progress: the concepts that came from their
 * material, and the time they have spent on them.
 */
export async function loadProgressSnapshot() {
  const [data, materials] = await Promise.all([loadDashboardData(), loadUserMaterials()]);
  const skills = materials.flatMap((material) => material.skills);

  return {
    averageMastery: Math.round(
      skills.reduce((sum, skill) => sum + skill.mastery, 0) / Math.max(1, skills.length),
    ),
    independentSkills: skills.filter((skill) => skill.mastery >= 50).length,
    totalSkills: skills.length,
    weeklyMinutes: data.weeklyActivity.reduce((sum, day) => sum + day.minutes, 0),
    materials: materials.map((material) => {
      const mastery = material.skills.length
        ? Math.round(
            material.skills.reduce((sum, skill) => sum + skill.mastery, 0) /
              material.skills.length,
          )
        : 0;
      return {
        id: material.id,
        title: material.title,
        status: material.status,
        mastery,
        progress: mastery,
        nextSkillId:
          material.skills.find((skill) => skill.mastery < 90)?.id ?? material.skills[0]?.id ?? null,
      };
    }),
    stages: STAGE_LABELS,
  };
}
