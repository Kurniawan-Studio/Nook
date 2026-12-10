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
      <div className={cn("rounded-[1.6rem] border p-6 sm:p-8", correct ? "border-success/20 bg-success-soft" : "border-sand bg-warm-white")}>
        <div className="flex items-start gap-4">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", correct ? "bg-success text-white" : "bg-white text-[#8a6b2f] shadow-sm")}>
            {correct ? <Check size={20} /> : <RotateCcw size={19} />}
          </span>
          <div>
            <p className={cn("text-[0.65rem] font-bold uppercase tracking-[0.14em]", correct ? "text-success" : "text-[#8a6b2f]")}>
              {correct ? "Concept reinforced" : "A useful correction"}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold">
              {correct ? "That’s right—and here’s why." : "Good thinking. Here’s the nuance."}
            </h1>
          </div>
        </div>

        <div className="mt-6 border-t border-current/10 pt-5">
          <p className="text-sm leading-7 text-ink-soft">{explanation}</p>
          {misconception && (
            <div className="mt-5 flex gap-3 rounded-2xl bg-white/65 p-4">
              <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#8a6b2f]" />
              <div>
                <p className="text-xs font-bold text-ink">The key distinction</p>
                <p className="mt-1 text-xs leading-5 text-ink-faint">{misconception}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {mastery && (
        <div className="mt-4 grid gap-4 rounded-[1.4rem] border border-line bg-paper p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
          <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><TrendingUp size={17} /></span>
          <div>
            <p className="text-xs font-bold text-ink">{mastery.feedback}</p>
            <p className="mt-1 text-[0.68rem] text-ink-faint">Your mastery estimate updates from evidence, not answer count.</p>
          </div>
          <div className="text-left sm:text-right">
            <p className="font-display text-xl font-semibold text-pine">
              {mastery.previousMastery}% <span className="text-ink-faint">→</span> {mastery.nextMastery}%
            </p>
            <p className="text-[0.6rem] font-semibold text-ink-faint">Estimated mastery</p>
          </div>
        </div>
      )}

      <button type="button" onClick={onContinue} className="button-primary mt-6 w-full !min-h-[3.25rem]">
        {isLast ? "See my session insight" : "Continue gently"} <ArrowRight size={16} />
      </button>
      <p className="mt-3 text-center text-[0.65rem] text-ink-faint">
        {correct ? "That answer is now part of your learning history." : "Mistakes are useful when they reveal what to revisit."}
      </p>
    </div>
  );
}
