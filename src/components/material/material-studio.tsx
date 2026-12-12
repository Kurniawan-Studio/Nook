"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Loader2,
  MessageCircleQuestion,
  Sparkles,
  Wand2,
} from "lucide-react";
import { generateMaterialAction, searchMaterialAction } from "@/lib/actions";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

type Answer = {
  answer: string;
  sources: string[];
  usedAssistant: boolean;
  fromOwnMaterial: boolean;
};

/**
 * The one thing this app is for: ask a question, and turn it into your own
 * study material.
 *
 * The learner writes what they want to learn and presses one button. The
 * answer comes first, so they can see it is worth it. Then one clear "Oke"
 * writes the explanation, the concepts and the questions into their library.
 */
export function MaterialStudio({ compact = false }: { compact?: boolean }) {
  const { materials, refresh } = useApp();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, startAsking] = useTransition();
  const [building, startBuilding] = useTransition();
  const [materialId, setMaterialId] = useState<string | null>(null);

  const built = materialId ? materials.find((material) => material.id === materialId) : null;
  const isReady = built?.status === "ready";
  const firstSkill = built?.skills?.[0];

  // The study set is written in the background, so the page keeps checking
  // until it is ready.
  useEffect(() => {
    if (!built || built.status !== "pending") return;
    const timer = setInterval(() => {
      void refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [built, refresh]);

  function ask(event: React.FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 2) return;

    setError(null);
    setAnswer(null);
    setMaterialId(null);

    startAsking(async () => {
      const response = await searchMaterialAction(text);
      if (!response.success) {
        setError(response.error ?? "We couldn't answer that.");
        return;
      }
      setAnswer({
        answer: response.answer ?? "",
        sources: response.sources ?? [],
        usedAssistant: response.usedAssistant ?? false,
        fromOwnMaterial: response.fromOwnMaterial ?? false,
      });
    });
  }

  function build() {
    const text = question.trim();
    if (text.length < 2) return;

    setError(null);
    startBuilding(async () => {
      const response = await generateMaterialAction(text, answer?.answer);
      if (!response.success) {
        setError(response.error ?? "We couldn't build your material.");
        return;
      }
      setMaterialId(response.materialId ?? null);
      await refresh();
    });
  }

  return (
    <div className="w-full">
      <form onSubmit={ask} className="flex flex-col gap-3 sm:flex-row">
        <label className="relative block flex-1">
          <span className="sr-only">Ask anything you want to learn</span>
          <MessageCircleQuestion
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-pine"
          />
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            className={cn(
              "input-control !pl-12 !text-base",
              compact ? "!min-h-[3.25rem]" : "!min-h-[3.75rem]",
            )}
            placeholder="What do you want to learn today?"
            maxLength={300}
            dir="auto"
            enterKeyHint="go"
          />
        </label>
        <button
          type="submit"
          disabled={asking || building || question.trim().length < 2}
          className={cn(
            "button-primary !min-h-[3.75rem] !px-7 !text-sm",
            compact && "sm:!min-h-[3.25rem]",
          )}
        >
          {asking ? (
            <>
              <Loader2 size={17} className="animate-spin" /> Thinking…
            </>
          ) : (
            <>
              <Sparkles size={17} /> Ask
            </>
          )}
        </button>
      </form>

      {error ? (
        <p className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-xs leading-5 text-danger">
          {error}
        </p>
      ) : null}

      {answer ? (
        <div className="mt-5 rounded-[1.4rem] border border-line bg-paper p-4 sm:p-5">
          <p
            dir="auto"
            className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-soft"
          >
            {answer.answer}
          </p>

          {answer.sources.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {answer.sources.map((source) => (
                <span
                  key={source}
                  dir="auto"
                  className="max-w-full truncate rounded-full border border-line bg-canvas px-2.5 py-1 text-[0.65rem] font-bold text-ink-soft"
                >
                  {source}
                </span>
              ))}
            </div>
          ) : null}

          {!built ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-bold text-ink">
                {answer.fromOwnMaterial
                  ? "Turn this into your own study material."
                  : "Happy with this answer? Turn it into your own study material."}
              </p>
              <p className="mt-1 text-[0.65rem] leading-5 text-ink-faint">
                One click: we write the full explanation, break it into concepts, and write the
                questions so you can test yourself.
              </p>
              <button
                type="button"
                onClick={build}
                disabled={building}
                className="button-primary mt-3 w-full !min-h-[3.5rem] !text-sm"
              >
                {building ? (
                  <>
                    <Loader2 size={17} className="animate-spin" /> Writing your material…
                  </>
                ) : (
                  <>
                    <Wand2 size={17} /> Oke, build my material
                  </>
                )}
              </button>
            </div>
          ) : null}

          {built && !isReady ? (
            <div className="mt-5 flex items-center gap-3 rounded-2xl bg-mint-soft p-4">
              <Loader2 size={18} className="animate-spin text-pine" />
              <div>
                <p className="text-xs font-bold text-pine-dark">
                  Writing your study material…
                </p>
                <p className="mt-0.5 text-[0.65rem] text-ink-faint">
                  The explanation, the concepts and the questions are on their way.
                </p>
              </div>
            </div>
          ) : null}

          {built && isReady && firstSkill ? (
            <div className="mt-5 rounded-2xl border border-pine/15 bg-mint-soft p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-pine-dark">
                <Check size={14} /> Your material is ready
              </p>
              <p dir="auto" className="mt-1 break-words text-sm font-bold text-ink">
                {built.title}
              </p>
              <p className="mt-1 text-[0.65rem] text-ink-faint">
                {built.skills.length} concepts ·{" "}
                {built.skills.reduce((sum, skill) => sum + skill.mastery, 0) === 0
                  ? "fresh, not started yet"
                  : "you already started here"}
              </p>
              <Link
                href={`/material/${firstSkill.id}`}
                className="button-primary mt-3 w-full !min-h-[3.5rem] !text-sm"
              >
                <BookOpen size={17} /> Start learning now <ArrowRight size={16} />
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
