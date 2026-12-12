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
import type {
  DashboardData,
  LearningGoal,
  LearningMaterial,
  UserPreferences,
} from "@/lib/types";

const STORAGE_KEY = "nook.learning-state.v1";

type AppContextValue = {
  dashboard: DashboardData;
  materials: LearningMaterial[];
  preferences: UserPreferences;
  setPreferences: (preferences: UserPreferences) => void;
  setGoal: (goal: LearningGoal) => void;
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

  const value = useMemo(
    () => ({
      dashboard,
      materials,
      preferences,
      setPreferences,
      setGoal,
      refresh,
    }),
    [dashboard, materials, preferences, refresh, setGoal, setPreferences],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used within AppProvider");
  return value;
}
