import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label="NOOK home">
      <span
        className={cn(
          "relative grid size-9 shrink-0 place-items-center rounded-[0.72rem] border",
          inverse
            ? "border-white/15 bg-white/10 text-white"
            : "border-pine/15 bg-pine text-white",
        )}
        aria-hidden="true"
      >
        <span className="absolute inset-[7px] rounded-[0.4rem] border border-current/35" />
        <span className="relative size-1.5 rounded-full bg-current" />
      </span>
      {!compact && (
        <span
          className={cn(
            "font-display text-[1.35rem] font-semibold tracking-[-0.04em]",
            inverse ? "text-white" : "text-ink",
          )}
        >
          NOOK
        </span>
      )}
    </Link>
  );
}
