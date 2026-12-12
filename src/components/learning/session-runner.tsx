"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronLeft,
  Clock3,
  Coffee,
  Home,
  Pause,
  Play,
  Save,
  Sparkles,
  Target,
  Timer,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ChallengeCard } from "@/components/learning/challenge-card";
import { FeedbackPanel } from "@/components/learning/feedback-panel";
import { MasteryPill } from "@/components/mastery-pill";
import { ProgressRing } from "@/components/progress-ring";
import { MaterialReference } from "@/components/material/material-reference";
import {
  chooseChallenge,
  evaluateAnswer,
  selectNextDifficulty,
  sessionScore,
  updateMastery,
} from "@/lib/learning-engine";
import type {
  AttemptResult,
  Challenge,
  Difficulty,
  MasteryStage,
  Skill,
} from "@/lib/types";
import { useApp } from "@/providers/app-provider";
import { cn, clamp } from "@/lib/utils";

type Phase = "intro" | "question" | "feedback" | "break" | "complete";

/** Placeholder only: it is never shown, it just keeps the state shape valid. */
const PLACEHOLDER_CHALLENGE: Challenge = {
  id: "pending",
  skillId: "",
  type: "multiple-choice",
  difficulty: 1,
  eyebrow: "",
  prompt: "",
  explanation: "",
  hint: "",
  estimatedMinutes: 1,
};

export type SessionSavePayload = {
  sessionId: string;
  durationMinutes: number;
  attempts: AttemptResult[];
  reflection?: string;
  mood?: "easy" | "right" | "stretched";
};

export type SessionRunnerProps = {
  /** The skill being practised. Its own mastery estimate drives the pacing. */
  skill: Skill;
  /** The questions for this skill. Nothing is invented for the learner. */
  challenges: Challenge[];
  /** Shown above the skill title, e.g. the material or path it belongs to. */
  contextLabel: string;
  /** The learner's own material, kept one tap away while they answer. */
  reference?: { title: string; body: string } | null;
  /** Where the learner goes when they want something else. */
  backHref: string;
  backLabel: string;
  /** The next step after this session, when there is one. */
  next?: { href: string; title: string } | null;
  /** Persists the finished session. */
  save: (payload: SessionSavePayload) => Promise<{ success: boolean; error?: string }>;
  /** Optional instant feedback while the server is still saving. */
  onOptimistic?: (payload: SessionSavePayload) => void;
  /** Shown when there are no questions to practise yet. */
  emptyTitle: string;
  emptyCopy: string;
};

function playCompletionTone(enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(523.25, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(659.25, context.currentTime + 0.16);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.34);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.36);
    oscillator.onended = () => context.close();
  } catch {
    // Audio is an optional enhancement; never let it interrupt learning.
  }
}

/**
 * The session itself. It knows nothing about where the questions came from:
 * a learner's own material runs through the same evidence engine every time.
 */
export function SessionRunner({
  skill,
  challenges,
  contextLabel,
  reference,
  backHref,
  backLabel,
  next,
  save,
  onOptimistic,
  emptyTitle,
  emptyCopy,
}: SessionRunnerProps) {
  const router = useRouter();
  const { preferences } = useApp();

  const challengePool = (challenges ?? []).filter((challenge) => challenge.skillId === skill.id);

  const targetQuestions = Math.max(
    1,
    Math.min(clamp(Math.round(preferences.sessionLength / 4), 3, 6), challengePool.length),
  );
  const breakAt = targetQuestions >= 5 ? 3 : 2;

  const [phase, setPhase] = useState<Phase>("intro");
  const [attempts, setAttempts] = useState<AttemptResult[]>([]);
  const [currentAttempt, setCurrentAttempt] = useState<AttemptResult | null>(null);
  const [challenge, setChallenge] = useState<Challenge>(() => {
    const initialDifficulty = Math.max(1, Math.min(4, Math.round(skill.mastery / 25) + 1)) as Difficulty;
    return chooseChallenge(challengePool, skill, [], initialDifficulty) ?? PLACEHOLDER_CHALLENGE;
  });
  const [response, setResponse] = useState<string | string[]>([]);
  const [hintVisible, setHintVisible] = useState(false);
  const [hintCount, setHintCount] = useState(0);
  const [questionStartedAt, setQuestionStartedAt] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lastBreakAtSeconds, setLastBreakAtSeconds] = useState(0);
  const [reflection, setReflection] = useState("");
  const [mood, setMood] = useState<"easy" | "right" | "stretched" | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const sessionId = useRef("");
  const committedLocally = useRef(false);

  const masteryPreview = updateMastery(skill, [
    ...attempts,
    ...(currentAttempt ? [currentAttempt] : []),
  ]);

  useEffect(() => {
    if (phase === "complete" || phase === "break" || paused) return;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [paused, phase]);

  function resetQuestion(chosen: Challenge) {
    setChallenge(chosen);
    setHintVisible(false);
    setHintCount(0);
    setQuestionStartedAt(Date.now());
    setResponse(chosen.type === "ordering" ? (chosen.options ?? []).map((option) => option.id) : "");
    setPhase("question");
  }

  function startSession() {
    if (!sessionId.current) sessionId.current = crypto.randomUUID();
    resetQuestion(
      chooseChallenge(
        challengePool,
        skill,
        [],
        Math.max(1, Math.min(4, Math.round(skill.mastery / 25) + 1)) as Difficulty,
      ),
    );
  }

  function revealHint() {
    setHintVisible(true);
    setHintCount((value) => value + 1);
  }

  function canSubmit() {
    if (challenge.type === "ordering") return Array.isArray(response) && response.length > 1;
    if (challenge.type === "short-answer") return response.toString().trim().length > 1;
    return Boolean(response);
  }

  function submitAnswer() {
    if (!canSubmit()) return;
    const correct = evaluateAnswer(challenge, response);
    const attempt: AttemptResult = {
      challengeId: challenge.id,
      skillId: skill.id,
      difficulty: challenge.difficulty,
      correct,
      response,
      timeSpentSeconds: Math.max(1, Math.round((Date.now() - questionStartedAt) / 1000)),
      hintsUsed: hintCount,
    };
    setCurrentAttempt(attempt);
    setAttempts((value) => [...value, attempt]);
    if (correct) playCompletionTone(preferences.soundEffects);
    setPhase("feedback");
  }

  function continueLearning() {
    const nextAttempts = currentAttempt ? [...attempts] : attempts;
    setCurrentAttempt(null);

    if (nextAttempts.length >= targetQuestions) {
      setPhase("complete");
      return;
    }

    const breakDue =
      (nextAttempts.length === breakAt && lastBreakAtSeconds === 0) ||
      elapsedSeconds - lastBreakAtSeconds >= preferences.breakEvery * 60;

    if (breakDue && nextAttempts.length < targetQuestions) {
      setLastBreakAtSeconds(elapsedSeconds);
      setPhase("break");
      return;
    }

    const nextDifficulty = selectNextDifficulty(skill, nextAttempts, preferences.difficultyMode);
    resetQuestion(chooseChallenge(challengePool, skill, nextAttempts, nextDifficulty));
  }

  function resumeFromBreak() {
    const nextDifficulty = selectNextDifficulty(skill, attempts, preferences.difficultyMode);
    resetQuestion(chooseChallenge(challengePool, skill, attempts, nextDifficulty));
  }

  async function finishSession() {
    if (saving) return false;
    setSaving(true);
    setSaveError(null);
    const payload: SessionSavePayload = {
      sessionId: sessionId.current || crypto.randomUUID(),
      durationMinutes: Math.max(1, Math.round(elapsedSeconds / 60)),
      attempts,
      reflection: reflection.trim() || undefined,
      mood,
    };

    if (!committedLocally.current) {
      onOptimistic?.(payload);
      committedLocally.current = true;
    }

    try {
      const saveResult = await save(payload);
      if (!saveResult.success) {
        setSaveError(
          saveResult.error ?? "Your progress is safe on this device. Sign in again to sync it.",
        );
        return false;
      }
      return true;
    } catch {
      setSaveError("Your progress is safe on this device; sync will retry next time.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveAndNavigate(href: string) {
    if (attempts.length && !committedLocally.current) await finishSession();
    router.push(href);
  }

  const currentProgress = (attempts.length / targetQuestions) * 100;
  const correctCount = attempts.filter((attempt) => attempt.correct).length;
  const score = sessionScore(attempts);
  const avgTime = attempts.length
    ? Math.round(attempts.reduce((sum, attempt) => sum + attempt.timeSpentSeconds, 0) / attempts.length)
    : 0;
  const stageChanged = masteryPreview.stageChanged;

  // Nothing is invented for the learner. If a topic has no questions yet, the
  // session says so plainly instead of showing made-up material.
  if (challengePool.length === 0) {
    return (
      <SessionFrame elapsedSeconds={elapsedSeconds}>
        <div className="mx-auto grid min-h-[calc(100vh-6.5rem)] w-full max-w-2xl place-content-center py-16 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-mint text-pine">
            <BookOpen size={22} />
          </span>
          <h1 className="mt-6 font-display text-3xl sm:text-4xl">{emptyTitle}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-ink-soft">{emptyCopy}</p>
          <Link href={backHref} className="button-primary mx-auto mt-7">
            {backLabel} <ArrowRight size={16} />
          </Link>
        </div>
      </SessionFrame>
    );
  }

  if (phase === "intro") {
    return (
      <SessionFrame elapsedSeconds={elapsedSeconds}>
        <div className="mx-auto grid min-h-[calc(100vh-6.5rem)] w-full max-w-5xl items-center gap-12 py-10 lg:grid-cols-[1fr_auto]">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="eyebrow">Focused session</span>
              <MasteryPill stage={skill.stage} />
            </div>
            <p dir="auto" className="mt-8 break-words text-xs font-semibold text-ink-faint">
              {contextLabel} <span className="mx-2">·</span> {skill.shortTitle}
            </p>
            <h1
              dir="auto"
              className="mt-3 max-w-3xl break-words text-balance font-display text-[clamp(2.2rem,6.5vw,5.4rem)] font-medium leading-[0.97]"
            >
              {skill.title}
            </h1>
            <p
              dir="auto"
              className="mt-6 max-w-xl break-words text-pretty text-base leading-7 text-ink-soft sm:text-lg"
            >
              {skill.description} We’ll meet you at the right level, with one clear idea at a time.
            </p>

            <div className="mt-9 grid gap-2.5 sm:grid-cols-3 sm:gap-3">
              {[
                { icon: Target, label: "Session objective", value: `Build reliable ${skill.shortTitle.toLowerCase()} understanding` },
                { icon: Timer, label: "Your chosen length", value: `${preferences.sessionLength} minutes` },
                { icon: Brain, label: "Challenge level", value: preferences.difficultyMode === "adaptive" ? "Adapts to your evidence" : preferences.difficultyMode === "gentle" ? "Gentle and encouraging" : "A little more stretch" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-line bg-paper p-3.5 sm:p-4">
                  <item.icon size={15} className="text-pine" />
                  <p className="mt-2.5 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-ink-faint sm:mt-3">
                    {item.label}
                  </p>
                  <p dir="auto" className="mt-1.5 break-words text-xs font-bold leading-5 text-ink">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button type="button" onClick={startSession} className="button-primary !min-h-[3.25rem] !px-6">
                Begin focused session <ArrowRight size={16} />
              </button>
              <Link href={backHref} className="button-secondary !min-h-[3.25rem]">
                <ChevronLeft size={15} /> {backLabel}
              </Link>
            </div>
            <p className="mt-5 text-xs text-ink-faint">You can pause, take a break, or stop whenever you need. Nothing will be lost.</p>
          </div>

          <div className="hidden lg:block">
            <div className="relative">
              <div className="absolute inset-10 rounded-full bg-mint/50 blur-3xl" />
              <div className="surface-raised relative grid size-72 place-items-center rounded-full p-7 text-center">
                <div>
                  <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-mint text-pine"><BookOpen size={19} /></span>
                  <p className="mt-5 font-display text-5xl">{targetQuestions}</p>
                  <p className="mt-1 text-xs font-bold text-ink-soft">thoughtful challenges</p>
                  <div className="mx-auto mt-5 h-px w-16 bg-line" />
                  <p className="mt-4 text-[0.65rem] leading-5 text-ink-faint">No points. No punishment.<br />Just visible understanding.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SessionFrame>
    );
  }

  if (phase === "feedback" && currentAttempt) {
    return (
      <SessionFrame progress={currentProgress} elapsedSeconds={elapsedSeconds}>
        <div className="mx-auto min-h-[calc(100vh-6.5rem)] w-full max-w-5xl py-10 sm:py-14">
          <FeedbackPanel
            correct={currentAttempt.correct}
            explanation={challenge.explanation}
            misconception={challenge.misconception}
            mastery={masteryPreview}
            onContinue={continueLearning}
            isLast={attempts.length >= targetQuestions}
          />
        </div>
      </SessionFrame>
    );
  }

  if (phase === "break") {
    return (
      <SessionFrame progress={currentProgress} elapsedSeconds={elapsedSeconds}>
        <div className="mx-auto grid min-h-[calc(100vh-6.5rem)] w-full max-w-3xl place-content-center text-center">
          <span className="animate-breathe mx-auto grid size-16 place-items-center rounded-full bg-mint text-pine">
            <Coffee size={26} strokeWidth={1.7} />
          </span>
          <p className="eyebrow mt-8">Pause is productive</p>
          <h1 className="mt-3 font-display text-4xl sm:text-5xl">Let that settle.</h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-ink-soft">
            You’ve already built something meaningful. Step away for a minute if you’d like—the next challenge will be here when you return.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={resumeFromBreak} className="button-primary">
              I’m ready, continue <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => void saveAndNavigate("/dashboard")}
              disabled={saving}
              className="button-secondary"
            >
              <Home size={15} /> Stop here
            </button>
          </div>
          <p className="mt-5 text-[0.65rem] text-ink-faint">Your completed challenges already count as demonstrated progress.</p>
        </div>
      </SessionFrame>
    );
  }

  if (phase === "complete") {
    return (
      <SessionFrame progress={100} elapsedSeconds={elapsedSeconds}>
        <div className="mx-auto min-h-[calc(100vh-6.5rem)] w-full max-w-4xl py-10 sm:py-14">
          <div className="text-center">
            <span className="animate-pop mx-auto grid size-16 place-items-center rounded-full bg-pine text-white">
              <Check size={28} />
            </span>
            <p className="eyebrow mt-7">Session complete</p>
            <h1 className="mt-3 text-balance font-display text-3xl font-medium sm:text-6xl">
              You understand more than before.
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-ink-soft">
              That was focused, deliberate work. Here’s what changed—and nothing is erased when you take a break.
            </p>
          </div>

          <div className="surface mt-7 rounded-[1.7rem] p-4 sm:mt-9 sm:p-8">
            <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
              <div className="flex justify-center">
                <ProgressRing value={score} size={112} stroke={8} sublabel="session insight" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 dir="auto" className="break-words font-display text-2xl font-semibold sm:text-3xl">
                    {skill.title}
                  </h2>
                  <MasteryPill stage={masteryPreview.stage} />
                </div>
                <p className="mt-2 text-sm leading-6 text-ink-soft">{masteryPreview.feedback}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [`${correctCount}/${attempts.length}`, "clear answers"],
                    [`${Math.max(1, Math.round(elapsedSeconds / 60))}m`, "focused"],
                    [avgTime ? `${avgTime}s` : "—", "avg. thought time"],
                    [hintsUsedTotal(attempts), "hints used"],
                  ].map(([value, label]) => (
                    <div key={label} className="rounded-xl border border-line bg-canvas/70 p-3">
                      <p className="font-display text-lg font-semibold">{value}</p>
                      <p className="mt-0.5 text-[0.6rem] font-semibold text-ink-faint">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-pine/12 bg-mint-soft p-3.5 sm:mt-7 sm:p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint text-pine"><Sparkles size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-pine-dark">
                  {stageChanged ? `A new stage: ${masteryPreview.stage}` : masteryPreview.stage === "new" ? "A foundation established" : "Understanding strengthened"}
                </p>
                <p className="mt-1 text-[0.68rem] leading-5 text-ink-soft">
                  Mastery estimate moved from {masteryPreview.previousMastery}% to {masteryPreview.nextMastery}%.
                  {next ? ` You can continue to ${next.title} or return whenever it feels useful.` : " You can return whenever it feels useful."}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5 sm:mt-7 sm:pt-6">
              <label htmlFor="reflection" className="text-xs font-bold text-ink">What clicked for you?</label>
              <textarea
                id="reflection"
                value={reflection}
                onChange={(event) => setReflection(event.target.value)}
                className="input-control mt-2 min-h-20 resize-none sm:min-h-24"
                placeholder="Optional: a sentence is enough."
              />
              <p className="mt-2 text-[0.62rem] text-ink-faint">A brief reflection helps NOOK choose better follow-up ideas.</p>

              <fieldset className="mt-5">
                <legend className="text-xs font-bold text-ink">How did this session feel?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    ["easy", "It felt easy"],
                    ["right", "The level felt right"],
                    ["stretched", "I was a bit stretched"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMood(value as typeof mood)}
                      className={cn(
                        "rounded-full border px-3.5 py-2 text-xs font-bold transition-colors",
                        mood === value ? "border-pine bg-mint text-pine-dark" : "border-line bg-paper text-ink-soft hover:border-sage",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            {saveError && (
              <p className="mt-5 rounded-xl bg-warning-soft px-4 py-3 text-xs text-warning">{saveError}</p>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row">
              <button type="button" onClick={finishSession} disabled={saving} className="button-primary flex-1 !min-h-[3.25rem]">
                {saving ? "Saving progress…" : <><Save size={16} /> Save & finish</>}
              </button>
              {next ? (
                <button
                  type="button"
                  onClick={() => void saveAndNavigate(next.href)}
                  disabled={saving}
                  className="button-secondary !min-h-[3.25rem]"
                >
                  Continue to {next.title}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void saveAndNavigate("/dashboard")}
                disabled={saving}
                className="button-secondary !min-h-[3.25rem]"
              >
                <Home size={15} /> Home
              </button>
            </div>
            {attempts.some((attempt) => !attempt.correct) && (
              <p className="mt-4 text-center text-[0.65rem] text-ink-faint">
                Your corrections helped reveal exactly what was worth revisiting. That was useful.
              </p>
            )}
          </div>
        </div>
      </SessionFrame>
    );
  }

  return (
    <SessionFrame
      progress={currentProgress}
      elapsedSeconds={elapsedSeconds}
      paused={paused}
      onTogglePause={() => setPaused((value) => !value)}
    >
      <div className="mx-auto flex min-h-[calc(100vh-6.5rem)] w-full max-w-4xl flex-col justify-start py-5 sm:justify-center sm:py-14">
        {reference ? <MaterialReference title={reference.title} body={reference.body} /> : null}

        <ChallengeCard
          challenge={challenge}
          response={response}
          onChange={setResponse}
          hintVisible={hintVisible}
          onRevealHint={revealHint}
          topic={skill.title}
        />

        {/* On a phone the action stays in reach at the bottom of the screen. */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:static sm:mt-7 sm:flex sm:items-center sm:justify-between sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none">
          <div className="mx-auto flex w-full max-w-4xl flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => void saveAndNavigate("/dashboard")}
              disabled={saving}
              className="button-ghost"
            >
              <X size={14} /> Save and leave
            </button>
            <button
              type="button"
              onClick={submitAnswer}
              disabled={!canSubmit()}
              className="button-primary !min-h-[3.25rem] sm:min-w-52"
            >
              Check my understanding <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="h-20 sm:hidden" aria-hidden="true" />
      </div>
    </SessionFrame>
  );
}

function hintsUsedTotal(attempts: AttemptResult[]) {
  return String(attempts.reduce((sum, attempt) => sum + attempt.hintsUsed, 0));
}

export function SessionFrame({
  children,
  progress,
  elapsedSeconds = 0,
  paused = false,
  onTogglePause,
}: {
  children: React.ReactNode;
  progress?: number;
  elapsedSeconds?: number;
  paused?: boolean;
  onTogglePause?: () => void;
}) {
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/88 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center gap-5">
          <BrandMark />
          <div className="mx-auto hidden h-1.5 max-w-2xl flex-1 overflow-hidden rounded-full bg-line sm:block">
            <div
              className="h-full rounded-full bg-pine transition-[width] duration-500 ease-out"
              style={{ width: `${clamp(progress ?? 0, 0, 100)}%` }}
            />
          </div>
          <div className="ml-auto flex items-center gap-2 sm:ml-0">
            <div className="flex h-9 items-center gap-2 rounded-xl border border-line bg-paper px-3">
              <Clock3 size={13} className="text-pine" />
              <span className="font-mono text-xs font-semibold tabular-nums">
                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
              </span>
            </div>
            {onTogglePause && (
              <button
                type="button"
                onClick={onTogglePause}
                className="grid size-9 place-items-center rounded-xl border border-line bg-paper text-ink-soft hover:bg-mint-soft hover:text-pine"
                aria-label={paused ? "Resume session" : "Pause session"}
              >
                {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
              </button>
            )}
            <Link href="/dashboard" className="grid size-9 place-items-center rounded-xl border border-line bg-paper text-ink-soft hover:bg-mint-soft hover:text-pine" aria-label="Exit session">
              <X size={16} />
            </Link>
          </div>
        </div>
        {progress !== undefined && <div className="h-0.5 bg-line sm:hidden"><div className="h-full bg-pine transition-[width] duration-500" style={{ width: `${clamp(progress, 0, 100)}%` }} /></div>}
      </header>

      {paused && onTogglePause && (
        <div className="fixed inset-0 z-50 grid place-content-center bg-canvas/88 px-6 text-center backdrop-blur-md">
          <span className="animate-breathe mx-auto grid size-16 place-items-center rounded-full bg-mint text-pine">
            <Pause size={25} fill="currentColor" />
          </span>
          <p className="eyebrow mt-7">Nicely done</p>
          <h2 className="mt-2 font-display text-4xl">Session paused.</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink-soft">Nothing is lost. Return when your attention is ready.</p>
          <button type="button" onClick={onTogglePause} className="button-primary mx-auto mt-7">
            Continue learning <Play size={15} fill="currentColor" />
          </button>
        </div>
      )}

      <main className="container-page">{children}</main>
    </div>
  );
}

export type { MasteryStage };
