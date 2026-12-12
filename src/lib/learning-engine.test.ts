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
import type { AttemptResult, Challenge, Skill } from "@/lib/types";

// Minimal fixtures for the engine itself. They are not product content.
const skill: Skill = {
  id: "skill-test",
  title: "Test concept",
  shortTitle: "Test concept",
  description: "A concept used only by the engine tests.",
  mastery: 0,
  confidence: 0,
  stage: "new",
  attempts: 0,
  lastPracticed: "",
  prerequisites: [],
};

const multipleChoice: Challenge = {
  id: "ch-test-1",
  skillId: skill.id,
  type: "multiple-choice",
  difficulty: 3,
  eyebrow: "Test",
  prompt: "Which option is correct?",
  options: [
    { id: "a", label: "Option A" },
    { id: "b", label: "Option B" },
  ],
  correctOptionId: "b",
  explanation: "Because B is correct.",
  hint: "Think again.",
  estimatedMinutes: 2,
};

const ordering: Challenge = {
  id: "ch-test-2",
  skillId: skill.id,
  type: "ordering",
  difficulty: 3,
  eyebrow: "Test",
  prompt: "Put the steps in order.",
  options: [
    { id: "one", label: "One" },
    { id: "two", label: "Two" },
    { id: "three", label: "Three" },
  ],
  correctOrder: ["one", "two", "three"],
  explanation: "In that order.",
  hint: "Start from the beginning.",
  estimatedMinutes: 2,
};

const challenges: Challenge[] = [multipleChoice, ordering];

function attempt(overrides: Partial<AttemptResult> = {}): AttemptResult {
  return {
    challengeId: "ch-test-1",
    skillId: skill.id,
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
    attempt({ challengeId: "ch-test-2", difficulty: 4 }),
  ]);
  assert.ok(update.nextMastery > update.previousMastery);
  assert.ok(["learning", "independent", "fluent"].includes(update.stage));
  assert.ok(update.feedback.length > 10);
});

test("multiple choice accepts the correct option and rejects others", () => {
  assert.equal(evaluateAnswer(multipleChoice, "b"), true);
  assert.equal(evaluateAnswer(multipleChoice, "a"), false);
});

test("short answers are checked the same way in every script", () => {
  const shortAnswer: Challenge = {
    ...multipleChoice,
    id: "ch-test-3",
    type: "short-answer",
    prompt: "What does the leaf absorb?",
    acceptedAnswers: ["cahaya", "光", "свет"],
  };

  assert.equal(evaluateAnswer(shortAnswer, "Cahaya"), true);
  assert.equal(evaluateAnswer(shortAnswer, "  cahaya  "), true);
  assert.equal(evaluateAnswer(shortAnswer, "光。"), true);
  assert.equal(evaluateAnswer(shortAnswer, "свет"), true);
  assert.equal(evaluateAnswer(shortAnswer, "the leaf absorbs cahaya"), true);
  assert.equal(evaluateAnswer(shortAnswer, "air"), false);
});

test("ordering answers must match exactly", () => {
  assert.ok(ordering.correctOrder);
  assert.equal(evaluateAnswer(ordering, ordering.correctOrder!), true);
  assert.equal(
    evaluateAnswer(ordering, [...ordering.correctOrder!].reverse()),
    false,
  );
});

test("adaptive difficulty rises after confident success and falls after struggle", () => {
  const rising = selectNextDifficulty({ ...skill, mastery: 42 }, [
    attempt({ difficulty: 2 }),
    attempt({ difficulty: 2, challengeId: "ch-test-2" }),
  ]);
  assert.equal(rising, 3);

  const falling = selectNextDifficulty({ ...skill, mastery: 78 }, [
    attempt({ difficulty: 4, correct: false }),
    attempt({ difficulty: 4, correct: false, challengeId: "ch-test-2" }),
  ]);
  assert.equal(falling, 2);
});

test("challenge selection prefers unseen material at the desired difficulty", () => {
  const chosen = chooseChallenge(challenges, skill, [], 3);
  assert.equal(chosen.skillId, skill.id);
  assert.equal(chosen.difficulty, 3);
});

test("session insight weighs correctness, hints, and difficulty", () => {
  assert.equal(sessionScore([]), 0);
  const perfect = sessionScore([attempt(), attempt({ difficulty: 4 })]);
  const hinted = sessionScore([attempt({ hintsUsed: 2 }), attempt({ difficulty: 4 })]);
  assert.ok(perfect > hinted);
  assert.ok(perfect <= 100);
});
