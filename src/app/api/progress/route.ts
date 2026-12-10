import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadDashboardData, loadProgressSnapshot, loadUserPreferences } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: "demo",
      message: "Supabase is not configured. Returning guided demo state.",
      progress: await loadProgressSnapshot(),
      dashboard: await loadDashboardData(),
      preferences: await loadUserPreferences(),
    });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { mode: "anonymous", error: "Sign in to load your progress." },
      { status: 401 },
    );
  }

  const [snapshot, dashboard, preferences] = await Promise.all([
    loadProgressSnapshot(),
    loadDashboardData(),
    loadUserPreferences(),
  ]);

  return NextResponse.json({
    mode: "supabase",
    userId: user.id,
    progress: snapshot,
    dashboard,
    preferences,
    goals: dashboard.goals,
    recentEvents: dashboard.recentEvents,
  });
}
