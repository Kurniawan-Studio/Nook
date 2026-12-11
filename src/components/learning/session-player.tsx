"use client";

import { SessionRunner, EMPTY_SKILL } from "@/components/learning/session-runner";
import { completeSessionAction } from "@/lib/actions";
import type { Challenge } from "@/lib/types";
import { useApp } from "@/providers/app-provider";

/**
 * A session on the shared catalogue. The learner owns the material in the
 * other route; both run through the same evidence engine.
 */
export function SessionPlayer({
  skillId,
  challenges,
}: {
  skillId: string;
  challenges?: Challenge[];
}) {
  const { dashboard, completeSession } = useApp();
  const path = dashboard.paths.find((item) => item.skills.some((skill) => skill.id === skillId));
  const skill = path?.skills.find((item) => item.id === skillId) ?? dashboard.paths[0]?.skills[0] ?? EMPTY_SKILL;
  const nextSkill = path?.skills.find((item) => item.id === skill.nextSkillId);

  return (
    <SessionRunner
      skill={skill}
      challenges={challenges ?? []}
      contextLabel={path?.shortTitle ?? "Your library"}
      backHref="/learn"
      backLabel="Choose another concept"
      next={nextSkill ? { href: `/session/${nextSkill.id}`, title: nextSkill.shortTitle } : null}
      emptyTitle="Questions for this topic are not ready yet."
      emptyCopy="We never fill the space with made-up questions. Choose another topic and we will get you started right away."
      onOptimistic={(payload) => {
        if (!path) return;
        completeSession({
          sessionId: payload.sessionId,
          pathId: path.id,
          skillId: skill.id,
          durationMinutes: payload.durationMinutes,
          attempts: payload.attempts,
          reflection: payload.reflection,
          mood: payload.mood,
        });
      }}
      save={async (payload) => {
        if (!path) return { success: false, error: "We couldn't save your progress." };
        const result = await completeSessionAction({
          sessionId: payload.sessionId,
          pathId: path.id,
          skillId: skill.id,
          durationMinutes: payload.durationMinutes,
          attempts: payload.attempts,
          reflection: payload.reflection,
          mood: payload.mood,
        });
        return result.success
          ? { success: true }
          : { success: false, error: result.error ?? "We couldn't save your progress." };
      }}
    />
  );
}
