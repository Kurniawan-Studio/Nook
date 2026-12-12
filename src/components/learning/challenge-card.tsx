"use client";

import { ArrowDown, ArrowUp, GripVertical, Lightbulb } from "lucide-react";
import { DIFFICULTY_LABELS } from "@/lib/learning-engine";
import { HelpButton } from "@/components/learning/help-button";
import type { Challenge } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ChallengeCard({
  challenge,
  response,
  onChange,
  result,
  correct,
  hintVisible,
  onRevealHint,
  topic,
}: {
  challenge: Challenge;
  response: string | string[];
  onChange: (response: string | string[]) => void;
  result?: boolean;
  correct?: boolean;
  hintVisible: boolean;
  onRevealHint: () => void;
  topic?: string;
}) {
  const selected = typeof response === "string" ? response : "";

  function moveOrdering(id: string, direction: -1 | 1) {
    const current = Array.isArray(response) ? response : [];
    const index = current.indexOf(id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return;
    const next = [...current];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  }

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        {challenge.eyebrow ? <p className="eyebrow">{challenge.eyebrow}</p> : <span />}
        <span className="rounded-full border border-line bg-canvas px-3 py-1 text-[0.65rem] font-bold text-ink-faint">
          {DIFFICULTY_LABELS[challenge.difficulty]}
        </span>
      </div>

      {challenge.context && (
        <div dir="auto" className="mt-5 rounded-2xl border border-line bg-canvas/70 px-4 py-3 text-xs leading-5 text-ink-soft">
          {challenge.context}
        </div>
      )}

      <h1 dir="auto" className="mt-5 break-words text-balance font-display text-[clamp(1.55rem,5.2vw,2.65rem)] font-medium leading-[1.15] text-ink sm:mt-6">
        {challenge.prompt}
      </h1>

      <div className="mt-6 sm:mt-8">
        {(challenge.type === "multiple-choice" || challenge.type === "true-false") && (
          <div className="grid gap-2.5 sm:gap-3" role="radiogroup" aria-label="Answer choices">
            {challenge.options?.map((option, index) => {
              const isSelected = selected === option.id;
              const isCorrectAnswer = result && option.id === challenge.correctOptionId;
              const isWrongSelection = result && isSelected && !correct;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={result}
                  onClick={() => onChange(option.id)}
                  className={cn(
                    "group flex w-full items-start gap-3 rounded-2xl border bg-paper p-3.5 text-left transition-all sm:p-5",
                    !result && "hover:-translate-y-0.5 hover:border-sage hover:shadow-soft",
                    isSelected && !result && "border-pine bg-mint-soft shadow-[0_0_0_1px_rgba(23,107,80,0.12)]",
                    isCorrectAnswer && "border-success bg-success-soft",
                    isWrongSelection && "border-danger/50 bg-danger-soft",
                    result && !isSelected && !isCorrectAnswer && "opacity-55",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-lg border text-[0.68rem] font-bold",
                      isCorrectAnswer && "border-success bg-success text-white",
                      isWrongSelection && "border-danger bg-danger text-white",
                      isSelected && !result && "border-pine bg-pine text-white",
                      !isSelected && "border-line-strong bg-white text-ink-faint group-hover:border-sage",
                    )}
                  >
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span dir="auto" className="min-w-0 pt-0.5">
                    <span className="block break-words text-sm font-bold leading-5 text-ink">{option.label}</span>
                    {option.detail && (
                      <span dir="auto" className="mt-1 block break-words text-xs leading-5 text-ink-faint">
                        {option.detail}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {challenge.type === "ordering" && (
          <div className="space-y-2" aria-label="Ordered answer choices">
            {(Array.isArray(response) ? response : []).map((id, index) => {
              const option = challenge.options?.find((item) => item.id === id);
              if (!option) return null;
              const isCorrectAnswer = result && challenge.correctOrder?.[index] === id;
              const hasWrongOrder = result && challenge.correctOrder?.[index] !== id;
              return (
                <div
                  key={id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl border bg-paper p-3 sm:gap-3 sm:p-3.5",
                    isCorrectAnswer && "border-success bg-success-soft",
                    hasWrongOrder && "border-danger/50 bg-danger-soft",
                  )}
                >
                  <GripVertical size={15} className="hidden shrink-0 text-ink-faint sm:block" />
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-canvas text-[0.68rem] font-bold text-ink-soft">{index + 1}</span>
                  <span dir="auto" className="min-w-0 flex-1 break-words text-xs font-semibold leading-5 text-ink">
                    {option.label}
                  </span>
                  {!result && (
                    <span className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => moveOrdering(id, -1)} disabled={index === 0} className="grid size-8 place-items-center rounded-lg border border-line text-ink-faint hover:bg-mint-soft hover:text-pine disabled:opacity-30" aria-label={`Move ${option.label} up`}>
                        <ArrowUp size={13} />
                      </button>
                      <button type="button" onClick={() => moveOrdering(id, 1)} disabled={index === (Array.isArray(response) ? response.length : 0) - 1} className="grid size-8 place-items-center rounded-lg border border-line text-ink-faint hover:bg-mint-soft hover:text-pine disabled:opacity-30" aria-label={`Move ${option.label} down`}>
                        <ArrowDown size={13} />
                      </button>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {challenge.type === "short-answer" && (
          <div>
            <label htmlFor="short-answer" className="mb-2 block text-xs font-bold text-ink-soft">Your answer</label>
            <input
              id="short-answer"
              value={selected}
              onChange={(event) => onChange(event.target.value)}
              disabled={result}
              className="input-control !text-base"
              placeholder="Type what you understand…"
              autoComplete="off"
              dir="auto"
            />
            <p className="mt-2 text-[0.68rem] text-ink-faint">A short phrase is enough. Precision matters more than length.</p>
          </div>
        )}
      </div>

      <div className="mt-5 min-h-11 sm:mt-6">
        {!hintVisible ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <button type="button" onClick={onRevealHint} className="button-ghost !px-1 text-ink-faint hover:!bg-transparent hover:!text-pine">
              <Lightbulb size={14} /> Need a small hint?
            </button>
            <HelpButton
              question={challenge.prompt}
              topic={topic}
              options={challenge.options?.map((option) => option.label)}
              fallback={challenge.hint}
            />
          </div>
        ) : (
          <div className="animate-rise flex gap-3 rounded-2xl border border-sand bg-warm-white px-4 py-3">
            <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#8a6b2f]" />
            <p dir="auto" className="break-words text-xs leading-5 text-ink-soft">{challenge.hint}</p>
          </div>
        )}
      </div>
    </div>
  );
}
