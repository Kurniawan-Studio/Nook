"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { demoDashboard, defaultPreferences } from "@/lib/demo-data";
import { updateMastery } from "@/lib/learning-engine";
import type {
  DashboardData,
  LearningGoal,
  SessionResult,
  UserPreferences,
} from "@/lib/types";

const STORAGE_KEY = "nook.learning-state.v1";

type StoredState = {
  dashboard: DashboardData;
  preferences: UserPreferences;
};

type AppContextValue = {
  dashboard: DashboardData;
  preferences: UserPreferences;
  hydrated: boolean;
  setPreferences: (preferences: UserPreferences) => void;
  setGoal: (goal: LearningGoal) => void;
  completeSession: (result: SessionResult) => void;
  resetDemo: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

function readStoredState(): StoredState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredState;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [dashboard, setDashboard] = useState<DashboardData>(demoDashboard);
  const [preferences, setPreferencesState] = useState<UserPreferences>(defaultPreferences);
  const [hydrated, setHydrated] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect -- Browser-local learning state
     can only be read after mount; deferring it would flash the demo state. */
  useEffect(() => {
    const stored = readStoredState();
    if (stored?.dashboard) setDashboard(stored.dashboard);
    if (stored?.preferences) {
      setPreferencesState({
        ...defaultPreferences,
        ...stored.preferences,
        weeklyDays:
          stored.preferences.weeklyDays ?? defaultPreferences.weeklyDays,
      });
    }
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ dashboard, preferences } satisfies StoredState),
    );
  }, [dashboard, hydrated, preferences]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = preferences.reducedMotion
      ? "true"
      : "false";
  }, [preferences.reducedMotion]);

  // The progress endpoint is an external system and only returns cloud state
  // after the local shell has hydrated.
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    fetch("/api/progress")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { mode?: string; dashboard?: DashboardData; preferences?: UserPreferences } | null) => {
        if (cancelled || payload?.mode !== "supabase") return;
        if (payload.dashboard) setDashboard(payload.dashboard);
        if (payload.preferences) {
          setPreferencesState({
            ...defaultPreferences,
            ...payload.preferences,
            weeklyDays:
              payload.preferences.weeklyDays ?? defaultPreferences.weeklyDays,
          });
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [hydrated]);

  const setPreferences = useCallback((next: UserPreferences) => {
    setPreferencesState(next);
  }, []);

  const setGoal = useCallback((goal: LearningGoal) => {
    setDashboard((current) => ({
      ...current,
      goals: current.goals.map((item) => (item.id === goal.id ? goal : item)),
    }));
  }, []);

  const completeSession = useCallback((result: SessionResult) => {
    setDashboard((current) => {
      const paths = current.paths.map((path) => {
        const skill = path.skills.find((item) => item.id === result.skillId);
        if (!skill) return path;
        const update = updateMastery(skill, result.attempts);
        const skills = path.skills.map((item) =>
          item.id === result.skillId
            ? {
                ...item,
                mastery: update.nextMastery,
                confidence: update.nextConfidence,
                stage: update.stage,
                attempts: item.attempts + result.attempts.length,
                lastPracticed: new Date().toISOString(),
              }
            : item,
        );
        const averageMastery = Math.round(
          skills.reduce((sum, item) => sum + item.mastery, 0) / skills.length,
        );
        return {
          ...path,
          skills,
          mastery: averageMastery,
          progress: Math.min(100, Math.round(averageMastery * 0.8)),
        };
      });

      const path = paths.find((item) => item.id === result.pathId);
      const skill = path?.skills.find((item) => item.id === result.skillId);
      const event = {
        id: `event-${Date.now()}`,
        kind: "session" as const,
        title: "Learning session completed",
        detail: skill
          ? `Your understanding of ${skill.shortTitle} became more reliable.`
          : "You made meaningful progress.",
        timestamp: new Date().toISOString(),
        skillId: result.skillId,
      };

      const goals = current.goals.map((goal) => {
        if (goal.unit === "minutes") {
          const nextCurrent = goal.current + result.durationMinutes;
          return {
            ...goal,
            current: nextCurrent,
            completed: nextCurrent >= goal.target,
          };
        }
        if (goal.unit === "sessions") {
          const nextCurrent = goal.current + 1;
          return { ...goal, current: nextCurrent, completed: nextCurrent >= goal.target };
        }
        return goal;
      });

      return {
        ...current,
        paths,
        goals,
        recentEvents: [event, ...current.recentEvents].slice(0, 8),
        weeklyActivity: current.weeklyActivity.map((day, index) =>
          index === current.weeklyActivity.length - 1
            ? {
                ...day,
                minutes: day.minutes + result.durationMinutes,
                masteryDelta: day.masteryDelta + Math.max(1, result.attempts.length),
                sessions: day.sessions + 1,
              }
            : day,
        ),
      };
    });
  }, []);

  const resetDemo = useCallback(() => {
    setDashboard(demoDashboard);
    setPreferencesState(defaultPreferences);
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(
    () => ({
      dashboard,
      preferences,
      hydrated,
      setPreferences,
      setGoal,
      completeSession,
      resetDemo,
    }),
    [
      completeSession,
      dashboard,
      hydrated,
      preferences,
      resetDemo,
      setGoal,
      setPreferences,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used within AppProvider");
  return value;
}
