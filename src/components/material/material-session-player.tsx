"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SessionRunner } from "@/components/learning/session-runner";
import { completeMaterialSessionAction, extendSkillAction } from "@/lib/actions";
import type { Challenge, Skill } from "@/lib/types";
import { useApp } from "@/providers/app-provider";

/**
 * A session on the learner's own material. The questions come from that
 * material only, and the progress is saved against that material.
 *
 * When the questions run out, the learner can ask for more and keep going.
 */
export function MaterialSessionPlayer({
  materialId,
  materialTitle,
  materialBody,
  skill,
  challenges,
  nextSkill,
}: {
  materialId: string;
  materialTitle: string;
  materialBody: string;
  skill: Skill;
  challenges: Challenge[];
  nextSkill: { id: string; title: string } | null;
}) {
  const { refresh } = useApp();
  const router = useRouter();
  const [writing, startWriting] = useTransition();

  function writeMore() {
    startWriting(async () => {
      await extendSkillAction(materialId, skill.id);
      await refresh();
      router.refresh();
    });
  }

  // Fresh questions arrive as new props. The key changes so the session starts
  // again with them instead of staying on the finished screen.
  const questionCount = challenges.length;

  return (
    <SessionRunner
      key={`${skill.id}-${questionCount}`}
      skill={skill}
      challenges={challenges}
      contextLabel={materialTitle}
      reference={{ title: materialTitle, body: materialBody }}
      backHref="/learn"
      backLabel="Back to my material"
      next={nextSkill ? { href: `/material/${nextSkill.id}`, title: nextSkill.title } : null}
      emptyTitle="No questions for this idea yet."
      emptyCopy="Nothing here is made up. We can write fresh questions for this idea in your language — press the button and keep going."
      onRequestMore={writeMore}
      moreLabel={writing ? "Writing questions…" : "Write questions for this idea"}
      onOptimistic={() => {
        void refresh();
      }}
      save={async (payload) => {
        const result = await completeMaterialSessionAction({
          sessionId: payload.sessionId,
          materialId,
          skillId: skill.id,
          durationMinutes: payload.durationMinutes,
          attempts: payload.attempts,
        });
        if (!result.success) {
          return {
            success: false,
            error: result.error ?? "We couldn't save your progress.",
          };
        }
        await refresh();
        return { success: true };
      }}
    />
  );
}
