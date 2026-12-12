"use client";

import { ArrowRight, Check, Lightbulb, RotateCcw, TrendingUp } from "lucide-react";
import type { MasteryUpdate } from "@/lib/types";
import { cn } from "@/lib/utils";

export function FeedbackPanel({
  correct,
  explanation,
  misconception,
  mastery,
  onContinue,
  isLast,
}: {
  correct: boolean;
  explanation: string;
  misconception?: string;
  mastery?: MasteryUpdate;
  onContinue: () => void;
  isLast: boolean;
}) {
  return (
    <div className="animate-rise mx-auto w-full max-w-2xl" role="status" aria-live="polite">
      <div
        className={cn(
          "rounded-[1.4rem] border p-4 sm:rounded-[1.6rem] sm:p-8",
          correct ? "border-success/20 bg-success-soft" : "border-sand bg-warm-white",
        )}
      >
        <div className="flex items-start gap-3 sm:gap-4">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl sm:size-11 sm:rounded-2xl",
              correct ? "bg-success text-white" : "bg-white text-[#8a6b2f] shadow-sm",
            )}
          >
            {correct ? <Check size={18} /> : <RotateCcw size={17} />}
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                "text-[0.6rem] font-bold uppercase tracking-[0.14em] sm:text-[0.65rem]",
                correct ? "text-success" : "text-[#8a6b2f]",
              )}
            >
              {correct ? "Concept reinforced" : "A useful correction"}
            </p>
            <h1 className="mt-1.5 text-balance font-display text-xl font-semibold leading-tight sm:mt-2 sm:text-3xl">
              {correct ? "That’s right—and here’s why." : "Good thinking. Here’s the nuance."}
            </h1>
          </div>
        </div>

        <div className="mt-4 border-t border-current/10 pt-4 sm:mt-6 sm:pt-5">
          <p dir="auto" className="break-words text-sm leading-6 text-ink-soft sm:leading-7">
            {explanation}
          </p>
          {misconception && (
            <div className="mt-4 flex gap-3 rounded-2xl bg-white/65 p-3.5 sm:mt-5 sm:p-4">
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#8a6b2f]" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">The key distinction</p>
                <p dir="auto" className="mt-1 break-words text-xs leading-5 text-ink-faint">
                  {misconception}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {mastery && (
        <div className="mt-4 grid gap-3 rounded-[1.4rem] border border-line bg-paper p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-4 sm:p-5">
          <span className="hidden size-10 place-items-center rounded-xl bg-mint text-pine sm:grid">
            <TrendingUp size={17} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-ink">{mastery.feedback}</p>
            <p className="mt-1 text-[0.68rem] leading-5 text-ink-faint">
              Your mastery estimate updates from evidence, not answer count.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-display text-xl font-semibold text-pine">
              {mastery.previousMastery}% <span className="text-ink-faint">→</span> {mastery.nextMastery}%
            </p>
            <p className="text-[0.6rem] font-semibold text-ink-faint">Estimated mastery</p>
          </div>
        </div>
      )}

      <p className="mt-4 text-center text-[0.65rem] text-ink-faint">
        {correct
          ? "That answer is now part of your learning history."
          : "Mistakes are useful when they reveal what to revisit."}
      </p>

      {/* The explanation can be long, so on a phone the next step stays in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0 sm:backdrop-blur-none">
        <div className="mx-auto w-full max-w-2xl">
          <button
            type="button"
            onClick={onContinue}
            className="button-primary w-full !min-h-[3.25rem]"
          >
            {isLast ? "See my session insight" : "Continue gently"} <ArrowRight size={16} />
          </button>
        </div>
      </div>
      <div className="h-20 sm:hidden" aria-hidden="true" />
    </div>
  );
}
