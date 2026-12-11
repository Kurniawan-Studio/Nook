import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { AppProvider } from "@/providers/app-provider";
import { loadDashboardData, loadUserMaterials, loadUserPreferences } from "@/lib/data";

export const metadata: Metadata = {
  title: "Learning space",
};

export default async function LearningLayout({ children }: { children: React.ReactNode }) {
  // The learner's own state is loaded on the server, so the first paint shows
  // real data — never sample content.
  const [dashboard, preferences, materials] = await Promise.all([
    loadDashboardData(),
    loadUserPreferences(),
    loadUserMaterials(),
  ]);

  return (
    <AppProvider initialDashboard={dashboard} initialPreferences={preferences} initialMaterials={materials}>
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
