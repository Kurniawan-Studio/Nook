import type { Metadata } from "next";
import { SessionPlayer } from "@/components/learning/session-player";

export const metadata: Metadata = {
  title: "Focused session",
};

export default async function SessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <SessionPlayer skillId={decodeURIComponent(sessionId)} />;
}
