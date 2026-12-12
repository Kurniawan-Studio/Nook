"use client";

import { useState } from "react";
import { BookText, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The learner's own words, one tap away. It stays out of the way while the
 * question is on screen, and it never scrolls the page sideways on a phone.
 */
export function MaterialReference({ title, body }: { title: string; body: string }) {
  const [open, setOpen] = useState(false);
  const text = body.trim();
  if (!text) return null;

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-line bg-canvas/70">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex min-w-0 items-center gap-2">
          <BookText size={15} className="shrink-0 text-pine" />
          <span dir="auto" className="truncate text-xs font-bold text-ink">
            {title}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[0.65rem] font-bold text-ink-faint">
          {open ? "Hide" : "Open"}
          <ChevronDown
            size={14}
            className={cn("transition-transform duration-200", open && "rotate-180")}
          />
        </span>
      </button>

      {open ? (
        <div className="max-h-56 overflow-y-auto overscroll-contain border-t border-line px-3.5 py-3 sm:max-h-72">
          <p
            dir="auto"
            className="whitespace-pre-wrap break-words text-xs leading-6 text-ink-soft"
          >
            {text}
          </p>
        </div>
      ) : null}
    </div>
  );
}
