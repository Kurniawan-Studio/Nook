"use client";

import { SessionRunner } from "@/components/learning/session-runner";
import { completeMaterialSessionAction } from "@/lib/actions";
import type { Challenge, Skill } from "@/lib/types";
import { useApp } from "@/providers/app-provider";

/**
 * A session on material the learner brought themselves. The questions come
 * from that material only, and the progress is saved against that material.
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

  return (
    <SessionRunner
      skill={skill}
      challenges={challenges}
      contextLabel={materialTitle}
      reference={{ title: materialTitle, body: materialBody }}
      backHref="/learn"
      backLabel="Back to my material"
      next={nextSkill ? { href: `/material/${nextSkill.id}`, title: nextSkill.title } : null}
      emptyTitle="Questions for this idea are not ready yet."
      emptyCopy="We never fill the space with made-up questions. Go back to your material and we will get you started right away."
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
