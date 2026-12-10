import type { Metadata } from "next";
import { LearnClient } from "@/components/learning/learn-client";

export const metadata: Metadata = {
  title: "Learn",
};

export default function LearnPage() {
  return <LearnClient />;
}
