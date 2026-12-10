import type { Metadata } from "next";
import { PlanClient } from "@/components/plan/plan-client";

export const metadata: Metadata = {
  title: "My plan",
};

export default function PlanPage() {
  return <PlanClient />;
}
