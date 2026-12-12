import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MaterialSessionPlayer } from "@/components/material/material-session-player";
import { loadMaterialChallenges, loadMaterialSkill } from "@/lib/data";
import { stageForMastery } from "@/lib/learning-engine";

export const metadata: Metadata = {
  title: "Focused session",
};

export default async function MaterialSessionPage({
  params,
}: {
  params: Promise<{ skillId: string }>;
}) {
  const { skillId } = await params;
  const context = await loadMaterialSkill(skillId);
  if (!context) notFound();

  const challenges = await loadMaterialChallenges(skillId);

  return (
    <MaterialSessionPlayer
      materialId={context.materialId}
      materialTitle={context.materialTitle}
      materialBody={context.materialBody}
      skill={{
        id: context.skill.id,
        title: context.skill.title,
        shortTitle: context.skill.title,
        description: context.skill.summary,
        mastery: context.skill.mastery,
        confidence: context.skill.confidence,
        stage: stageForMastery(context.skill.mastery),
        attempts: context.skill.attempts,
        lastPracticed: context.skill.lastPracticed,
        prerequisites: [],
      }}
      challenges={challenges}
      nextSkill={context.nextSkill}
    />
  );
}
