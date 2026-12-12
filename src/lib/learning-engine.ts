import type {
  AttemptResult,
  Challenge,
  Difficulty,
  MasteryStage,
  MasteryUpdate,
  Skill,
} from "@/lib/types";
import { clamp } from "@/lib/utils";

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  1: "Confidence builder",
  2: "Apply the idea",
  3: "Think it through",
  4: "Mastery check",
};

export const STAGE_LABELS: Record<MasteryStage, string> = {
  new: "Ready to begin",
  learning: "Learning",
  independent: "Independent",
  fluent: "Fluent",
  mastered: "Mastered",
};

export function stageForMastery(mastery: number): MasteryStage {
  if (mastery >= 90) return "mastered";
  if (mastery >= 75) return "fluent";
  if (mastery >= 50) return "independent";
  if (mastery > 0) return "learning";
  return "new";
}

/**
 * Normalises a typed answer so the same word is recognised in any script:
 * full-width characters, accents, extra spaces and trailing punctuation do not
 * decide whether the learner is right.
 */
function normalizeAnswer(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\s\u00a0\u2000-\u206f\u3000]+/g, " ")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/[^\p{L}\p{N}]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function evaluateAnswer(challenge: Challenge, response: string | string[]) {
  if (challenge.type === "ordering") {
    const expected = challenge.correctOrder ?? [];
    const actual = Array.isArray(response) ? response : [];
    return (
      expected.length === actual.length &&
      expected.every((item, index) => item === actual[index])
    );
  }

  if (challenge.type === "short-answer") {
    const typed = normalizeAnswer(Array.isArray(response) ? response[0] ?? "" : response);
    if (!typed) return false;

    return (challenge.acceptedAnswers ?? []).some((answer) => {
      const expected = normalizeAnswer(answer);
      if (!expected) return false;
      if (typed === expected) return true;
      // Whitespace is not the learner's mistake; punctuation is not either.
      if (typed.replace(/\s/g, "") === expected.replace(/\s/g, "")) return true;
      // A learner may answer in a slightly longer phrase. Only accept it when
      // the expected wording is long enough to be meaningful on its own.
      return expected.length >= 5 && typed.includes(expected);
    });
  }

  return response === challenge.correctOptionId;
}

/**
 * Evidence is intentionally bounded by difficulty and penalized for hints or
 * long hesitation. Mastery is an estimate of demonstrated understanding—not
 * a reward counter—so repeating an easy answer has diminishing value.
 */
export function evidenceScore(
  attempt: AttemptResult,
  previousConfidence: number,
): number {
  const difficultyWeight = 0.62 + attempt.difficulty * 0.06;
  const hintPenalty = Math.min(0.2, attempt.hintsUsed * 0.07);
  const hesitationPenalty =
    attempt.timeSpentSeconds > 90 ? 0.1 : attempt.timeSpentSeconds > 45 ? 0.04 : 0;
  const raw = attempt.correct
    ? difficultyWeight - hintPenalty - hesitationPenalty
    : -0.14;

  // High-confidence estimates move less; new skills can establish a baseline.
  const learningRate = 0.14 + (1 - previousConfidence) * 0.16;
  return clamp(raw * learningRate, -0.22, 0.22);
}

export function updateMastery(
  skill: Skill,
  attempts: AttemptResult[],
): MasteryUpdate {
  const previousMastery = skill.mastery;
  const previousConfidence = skill.confidence;
  let mastery = skill.mastery;
  let confidence = skill.confidence;

  for (const attempt of attempts.filter((item) => item.skillId === skill.id)) {
    mastery = clamp(mastery + evidenceScore(attempt, confidence) * 100, 0, 100);
    confidence = clamp(
      confidence + (attempt.correct ? 0.1 : 0.045) - (attempt.hintsUsed ? 0.025 : 0),
      0,
      1,
    );
  }

  const nextMastery = Math.round(mastery);
  const nextConfidence = Number(confidence.toFixed(2));
  const stage = stageForMastery(nextMastery);
  const stageChanged = stage !== skill.stage;
  const delta = nextMastery - previousMastery;

  let feedback = "Your understanding is becoming more reliable.";
  if (delta >= 8) {
    feedback = "You understand this concept more clearly now.";
  } else if (delta >= 3) {
    feedback = "You’re getting better at applying this idea.";
  } else if (delta <= -3) {
    feedback = "This exposed a useful gap to revisit—exactly what practice is for.";
  } else if (attempts.some((attempt) => !attempt.correct && attempt.hintsUsed === 0)) {
    feedback = "You corrected a misconception. That counts as progress.";
  }

  return {
    skillId: skill.id,
    previousMastery,
    nextMastery,
    previousConfidence,
    nextConfidence,
    stage,
    stageChanged,
    feedback,
  };
}

export function selectNextDifficulty(
  skill: Skill,
  attempts: AttemptResult[],
  mode: "adaptive" | "gentle" | "challenging" = "adaptive",
): Difficulty {
  const recent = attempts.slice(-3);
  const correct = recent.filter((attempt) => attempt.correct).length;
  const accuracy = recent.length ? correct / recent.length : 0;
  let target = skill.mastery < 40 ? 1 : skill.mastery < 65 ? 2 : skill.mastery < 85 ? 3 : 4;

  if (mode === "gentle") target = Math.max(1, target - 1);
  if (mode === "challenging") target = Math.min(4, target + 1);

  if (recent.length >= 2) {
    if (accuracy >= 0.8 && recent.every((attempt) => attempt.hintsUsed === 0)) {
      target += 1;
    } else if (accuracy <= 0.4) {
      target -= 1;
    }
  }

  return clamp(target, 1, 4) as Difficulty;
}

export function chooseChallenge(
  challenges: Challenge[],
  skill: Skill,
  attempts: AttemptResult[],
  difficulty: Difficulty,
) {
  const unseen = challenges.filter(
    (challenge) =>
      challenge.skillId === skill.id &&
      !attempts.some((attempt) => attempt.challengeId === challenge.id),
  );
  const pool = unseen.length
    ? unseen
    : challenges.filter((challenge) => challenge.skillId === skill.id);

  const exact = pool.filter((challenge) => challenge.difficulty === difficulty);
  const candidates = exact.length ? exact : pool;
  const closest = [...candidates].sort(
    (a, b) => Math.abs(a.difficulty - difficulty) - Math.abs(b.difficulty - difficulty),
  );

  return closest[0] ?? challenges[0];
}

export function sessionScore(attempts: AttemptResult[]) {
  if (!attempts.length) return 0;
  const weighted = attempts.reduce((sum, attempt) => {
    const base = attempt.correct ? 1 : 0;
    const quality = attempt.hintsUsed === 0 ? 1 : attempt.hintsUsed === 1 ? 0.85 : 0.7;
    return sum + base * quality * (0.82 + attempt.difficulty * 0.06);
  }, 0);
  return Math.min(100, Math.round((weighted / attempts.length) * 100));
}
