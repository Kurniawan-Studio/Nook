export type Difficulty = 1 | 2 | 3 | 4;

export type MasteryStage =
  | "new"
  | "learning"
  | "independent"
  | "fluent"
  | "mastered";

export type ChallengeType =
  | "multiple-choice"
  | "true-false"
  | "ordering"
  | "short-answer";

export type ChallengeOption = {
  id: string;
  label: string;
  detail?: string;
};

export type Challenge = {
  id: string;
  skillId: string;
  type: ChallengeType;
  difficulty: Difficulty;
  eyebrow: string;
  prompt: string;
  context?: string;
  options?: ChallengeOption[];
  correctOptionId?: string;
  acceptedAnswers?: string[];
  correctOrder?: string[];
  explanation: string;
  misconception?: string;
  hint: string;
  estimatedMinutes: number;
};

export type Skill = {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  mastery: number;
  confidence: number;
  stage: MasteryStage;
  attempts: number;
  lastPracticed: string;
  prerequisites: string[];
  nextSkillId?: string;
};

export type LearningPath = {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  category: string;
  icon: "chart" | "atom" | "layers" | "code";
  color: "forest" | "sage" | "sand" | "slate";
  progress: number;
  mastery: number;
  estimatedMinutes: number;
  nextSkillId: string;
  skills: Skill[];
};

/**
 * Kept for the shape of a finished session. Sessions now only ever run on a
 * learner's own material.
 */
export type SessionResult = {
  sessionId: string;
  materialId: string;
  skillId: string;
  durationMinutes: number;
  attempts: AttemptResult[];
  reflection?: string;
  mood?: "easy" | "right" | "stretched";
};

export type AttemptResult = {
  challengeId: string;
  skillId: string;
  difficulty: Difficulty;
  correct: boolean;
  response: string | string[];
  timeSpentSeconds: number;
  hintsUsed: number;
  confidenceBeforeAnswer?: number;
};

export type LearningGoal = {
  id: string;
  title: string;
  target: number;
  current: number;
  unit: "minutes" | "skills" | "sessions";
  cadence: "daily" | "weekdays" | "weekly" | "flexible";
  completed: boolean;
};

export type Achievement = {
  id: string;
  name: string;
  description: string;
  icon: "seed" | "compass" | "spark" | "layers" | "anchor" | "crown";
  earned: boolean;
  earnedAt?: string;
  tone: "green" | "white" | "grey";
  progress: number;
};

export type WeeklyActivity = {
  day: string;
  minutes: number;
  masteryDelta: number;
  sessions: number;
  isToday?: boolean;
};

export type ActivityEvent = {
  id: string;
  kind: "mastery" | "correction" | "milestone" | "session";
  title: string;
  detail: string;
  timestamp: string;
  skillId?: string;
};

export type UserPreferences = {
  displayName: string;
  sessionLength: 10 | 15 | 20 | 30 | 45;
  difficultyMode: "adaptive" | "gentle" | "challenging";
  pace: "slow" | "steady" | "intensive";
  breakEvery: 10 | 15 | 20 | 30;
  reducedMotion: boolean;
  soundEffects: boolean;
  reminders: boolean;
  reminderTime: string;
  learningGoal: string;
  weeklyDays: number[];
};

export type MaterialSkill = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  orderIndex: number;
  mastery: number;
  confidence: number;
  attempts: number;
  lastPracticed: string;
};

export type LearningMaterial = {
  id: string;
  title: string;
  body: string;
  source: "text" | "topic";
  status: "pending" | "ready" | "failed";
  note?: string;
  createdAt: string;
  skills: MaterialSkill[];
};

/** One skill inside a learner-owned material, ready to be practised. */
export type MaterialSkillContext = {
  materialId: string;
  materialTitle: string;
  materialBody: string;
  skill: MaterialSkill;
  nextSkill: { id: string; title: string } | null;
};

export type DashboardData = {
  goals: LearningGoal[];
  achievements: Achievement[];
  weeklyActivity: WeeklyActivity[];
  recentEvents: ActivityEvent[];
  personalBest: {
    label: string;
    value: string;
    detail: string;
  };
};

export type MasteryUpdate = {
  skillId: string;
  previousMastery: number;
  nextMastery: number;
  previousConfidence: number;
  nextConfidence: number;
  stage: MasteryStage;
  stageChanged: boolean;
  feedback: string;
};
