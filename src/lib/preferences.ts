import type { UserPreferences } from "@/lib/types";

/**
 * Neutral starting preferences. A learner arrives with nothing configured;
 * every value here is a gentle default, never a claim about their progress.
 */
export const defaultPreferences: UserPreferences = {
  displayName: "",
  sessionLength: 15,
  difficultyMode: "adaptive",
  pace: "steady",
  breakEvery: 20,
  reducedMotion: false,
  soundEffects: false,
  reminders: false,
  reminderTime: "19:00",
  learningGoal: "",
  weeklyDays: [1, 2, 4, 6],
};
