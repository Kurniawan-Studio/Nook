import type { Metadata } from "next";
import { SessionPlayer } from "@/components/learning/session-player";
import { loadSkillChallenges } from "@/lib/data";

export const metadata: Metadata = {
  title: "Focused session",
};

export default async function SessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const skillId = decodeURIComponent(sessionId);
  const challenges = await loadSkillChallenges(skillId);

  return <SessionPlayer skillId={skillId} challenges={challenges} />;
}
