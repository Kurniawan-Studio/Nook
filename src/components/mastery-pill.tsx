import { STAGE_LABELS } from "@/lib/learning-engine";
import type { MasteryStage } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MasteryPill({ stage, className }: { stage: MasteryStage; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-bold",
        stage === "mastered" && "border-pine/20 bg-pine text-white",
        stage === "fluent" && "border-pine/15 bg-mint text-pine-dark",
        stage === "independent" && "border-line bg-warm-white text-ink-soft",
        stage === "learning" && "border-line bg-canvas text-ink-soft",
        stage === "new" && "border-dashed border-line-strong bg-transparent text-ink-faint",
        className,
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          stage === "mastered" && "bg-white",
          stage === "fluent" && "bg-pine",
          stage === "independent" && "bg-sage",
          stage === "learning" && "bg-line-strong",
          stage === "new" && "bg-line-strong",
        )}
      />
      {STAGE_LABELS[stage]}
    </span>
  );
}
