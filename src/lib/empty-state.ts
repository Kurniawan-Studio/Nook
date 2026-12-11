import type { DashboardData, WeeklyActivity } from "@/lib/types";

/** A calm, honest zero-week for accounts that have not practised yet. */
export function emptyWeek(): WeeklyActivity[] {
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

export const EMPTY_PERSONAL_BEST = {
  label: "Longest focused session",
  value: "—",
  detail: "Finish a session to set your first benchmark.",
};

/**
 * The starting point of every learner: nothing learned, nothing claimed.
 * Everything on screen must be earned by the learner themselves.
 */
export const emptyDashboard: DashboardData = {
  paths: [],
  goals: [],
  achievements: [],
  weeklyActivity: emptyWeek(),
  recentEvents: [],
  personalBest: EMPTY_PERSONAL_BEST,
};
