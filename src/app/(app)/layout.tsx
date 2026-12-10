import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Learning space",
};

export default function LearningLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
