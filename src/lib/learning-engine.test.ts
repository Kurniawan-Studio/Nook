import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chooseChallenge,
  evaluateAnswer,
  evidenceScore,
  selectNextDifficulty,
  sessionScore,
  stageForMastery,
  updateMastery,
} from "@/lib/learning-engine";
import { demoChallenges, demoPaths } from "@/lib/demo-data";
import type { AttemptResult, Skill } from "@/lib/types";

const skill = demoPaths[0].skills.find((item) => item.id === "skill-sampling") as Skill;

function attempt(overrides: Partial<AttemptResult> = {}): AttemptResult {
  return {
    challengeId: "ch-sampling-1",
    skillId: "skill-sampling",
    difficulty: 3,
    correct: true,
    response: "b",
    timeSpentSeconds: 20,
    hintsUsed: 0,
    ...overrides,
  };
}

test("mastery stages use demonstrated thresholds", () => {
  assert.equal(stageForMastery(0), "new");
  assert.equal(stageForMastery(25), "learning");
  assert.equal(stageForMastery(50), "independent");
  assert.equal(stageForMastery(75), "fluent");
  assert.equal(stageForMastery(90), "mastered");
});

test("evidence stays bounded and penalizes hints", () => {
  const clean = evidenceScore(attempt(), 0.6);
  const hinted = evidenceScore(attempt({ hintsUsed: 2 }), 0.6);
  assert.ok(clean > hinted);
  assert.ok(evidenceScore(attempt({ correct: false }), 0) >= -0.22);
  assert.ok(evidenceScore(attempt(), 0.99) <= 0.22);
});

test("mastery update reports meaningful feedback", () => {
  const previous = { ...skill, mastery: 42, confidence: 0.58 };
  const update = updateMastery(previous, [
    attempt(),
    attempt({ challengeId: "ch-sampling-2", difficulty: 4 }),
  ]);
  assert.ok(update.nextMastery > update.previousMastery);
  assert.ok(["learning", "independent", "fluent"].includes(update.stage));
  assert.ok(update.feedback.length > 10);
});

test("multiple choice accepts the correct option and rejects others", () => {
  const challenge = demoChallenges[0];
  assert.equal(evaluateAnswer(challenge, "b"), true);
  assert.equal(evaluateAnswer(challenge, "a"), false);
});

test("ordering answers must match exactly", () => {
  const challenge = demoChallenges.find((item) => item.type === "ordering");
  assert.ok(challenge?.correctOrder);
  assert.equal(evaluateAnswer(challenge!, challenge.correctOrder!), true);
  assert.equal(
    evaluateAnswer(challenge!, [...challenge.correctOrder!].reverse()),
    false,
  );
});

test("adaptive difficulty rises after confident success and falls after struggle", () => {
  const rising = selectNextDifficulty({ ...skill, mastery: 42 }, [
    attempt({ difficulty: 2 }),
    attempt({ difficulty: 2, challengeId: "ch-sampling-2" }),
  ]);
  assert.equal(rising, 3);

  const falling = selectNextDifficulty({ ...skill, mastery: 78 }, [
    attempt({ difficulty: 4, correct: false }),
    attempt({ difficulty: 4, correct: false, challengeId: "ch-sampling-2" }),
  ]);
  assert.equal(falling, 2);
});

test("challenge selection prefers unseen material at the desired difficulty", () => {
  const chosen = chooseChallenge(demoChallenges, skill, [], 3);
  assert.equal(chosen.skillId, "skill-sampling");
  assert.equal(chosen.difficulty, 3);
});

test("session insight weighs correctness, hints, and difficulty", () => {
  assert.equal(sessionScore([]), 0);
  const perfect = sessionScore([attempt(), attempt({ difficulty: 4 })]);
  const hinted = sessionScore([attempt({ hintsUsed: 2 }), attempt({ difficulty: 4 })]);
  assert.ok(perfect > hinted);
  assert.ok(perfect <= 100);
});
