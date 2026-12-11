import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadDashboardData, loadProgressSnapshot, loadUserMaterials, loadUserPreferences } from "@/lib/data";
import { emptyDashboard } from "@/lib/empty-state";
import { defaultPreferences } from "@/lib/preferences";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: "empty",
      progress: await loadProgressSnapshot(),
      dashboard: emptyDashboard,
      preferences: defaultPreferences,
    });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { mode: "anonymous", error: "Sign in to load your progress." },
      { status: 401 },
    );
  }

  const [snapshot, dashboard, preferences, materials] = await Promise.all([
    loadProgressSnapshot(),
    loadDashboardData(),
    loadUserPreferences(),
    loadUserMaterials(),
  ]);

  return NextResponse.json({
    mode: "live",
    progress: snapshot,
    dashboard,
    preferences,
    materials,
    goals: dashboard.goals,
    recentEvents: dashboard.recentEvents,
  });
}
