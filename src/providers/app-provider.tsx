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
import { emptyDashboard } from "@/lib/empty-state";
import { defaultPreferences } from "@/lib/preferences";
import { updateMastery } from "@/lib/learning-engine";
import type {
  DashboardData,
  LearningGoal,
  LearningMaterial,
  SessionResult,
  UserPreferences,
} from "@/lib/types";

const STORAGE_KEY = "nook.learning-state.v1";

type AppContextValue = {
  dashboard: DashboardData;
  materials: LearningMaterial[];
  preferences: UserPreferences;
  setPreferences: (preferences: UserPreferences) => void;
  setGoal: (goal: LearningGoal) => void;
  completeSession: (result: SessionResult) => void;
  refresh: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

type ProgressPayload = {
  mode?: string;
  dashboard?: DashboardData;
  preferences?: UserPreferences;
  materials?: LearningMaterial[];
};

/** Reads the learner's own state from the server. */
async function fetchProgress(): Promise<ProgressPayload | null> {
  try {
    const response = await fetch("/api/progress");
    if (!response.ok) return null;
    return (await response.json()) as ProgressPayload;
  } catch {
    return null;
  }
}

export function AppProvider({
  children,
  initialDashboard,
  initialPreferences,
  initialMaterials,
}: {
  children: ReactNode;
  initialDashboard?: DashboardData;
  initialPreferences?: UserPreferences;
  initialMaterials?: LearningMaterial[];
}) {
  const [dashboard, setDashboard] = useState<DashboardData>(initialDashboard ?? emptyDashboard);
  const [materials, setMaterials] = useState<LearningMaterial[]>(initialMaterials ?? []);
  const [preferences, setPreferencesState] = useState<UserPreferences>(
    initialPreferences ?? defaultPreferences,
  );

  // The learner's own state arrives from the server. The browser only keeps a
  // small copy so the app still opens if the network hiccups.
  const applyPayload = useCallback((payload: ProgressPayload | null) => {
    if (!payload || payload.mode !== "live") return;
    if (payload.dashboard) setDashboard(payload.dashboard);
    if (payload.materials) setMaterials(payload.materials);
    if (payload.preferences) {
      setPreferencesState({
        ...defaultPreferences,
        ...payload.preferences,
        weeklyDays: payload.preferences.weeklyDays ?? defaultPreferences.weeklyDays,
      });
    }
  }, []);

  const refresh = useCallback(async () => {
    const payload = await fetchProgress();
    applyPayload(payload);
  }, [applyPayload]);

  const building = materials.some((material) => material.status === "pending");

  useEffect(() => {
    if (!building) return;
    let cancelled = false;
    const startedAt = Date.now();
    // The questions are built in the background, so the page keeps checking
    // until they are ready.
    const timer = setInterval(() => {
      if (cancelled) return;
      if (Date.now() - startedAt > 3 * 60_000) {
        clearInterval(timer);
        return;
      }
      fetchProgress().then((payload) => {
        if (!cancelled) applyPayload(payload);
      });
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [building, applyPayload]);

  useEffect(() => {
    let cancelled = false;
    // The server already sent the first state; this only catches up on
    // anything that changed while the tab was open.
    fetchProgress().then((payload) => {
      if (cancelled) return;
      applyPayload(payload);
    });
    return () => {
      cancelled = true;
    };
  }, [applyPayload]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ dashboard, preferences } satisfies { dashboard: DashboardData; preferences: UserPreferences }),
      );
    } catch {
      // A full or blocked storage must never interrupt learning.
    }
  }, [dashboard, preferences]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = preferences.reducedMotion
      ? "true"
      : "false";
  }, [preferences.reducedMotion]);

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

  const value = useMemo(
    () => ({
      dashboard,
      materials,
      preferences,
      setPreferences,
      setGoal,
      completeSession,
      refresh,
    }),
    [
      completeSession,
      dashboard,
      materials,
      preferences,
      refresh,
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
