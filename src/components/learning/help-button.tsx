"use client";

import { useState, useTransition } from "react";
import { Loader2, MessageCircleQuestion, X } from "lucide-react";
import { askForHelpAction } from "@/lib/actions";

export function HelpButton({
  question,
  topic,
  options,
  fallback,
}: {
  question: string;
  topic?: string;
  options?: string[];
  fallback: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function ask() {
    startTransition(async () => {
      const result = await askForHelpAction({ question, topic, options, fallback });
      setText(result.success ? (result.text ?? fallback) : fallback);
      setOpen(true);
    });
  }

  if (open && text) {
    return (
      <div className="animate-rise flex gap-3 rounded-2xl border border-pine/15 bg-mint-soft px-4 py-3">
        <MessageCircleQuestion size={16} className="mt-0.5 shrink-0 text-pine" />
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-5 text-ink-soft">{text}</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-2 inline-flex items-center gap-1 text-[0.65rem] font-bold text-pine hover:underline"
          >
            <X size={11} /> Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={ask}
      disabled={pending}
      className="button-ghost !px-1 text-ink-faint hover:!bg-transparent hover:!text-pine"
    >
      {pending ? (
        <>
          <Loader2 size={14} className="animate-spin" /> Thinking with you…
        </>
      ) : (
        <>
          <MessageCircleQuestion size={14} /> Can you explain this one?
        </>
      )}
    </button>
  );
}
