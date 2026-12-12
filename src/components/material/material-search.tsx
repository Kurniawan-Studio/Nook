"use client";

import { useState, useTransition } from "react";
import { BookMarked, Loader2, Search, Sparkles } from "lucide-react";
import { searchMaterialAction } from "@/lib/actions";
import { cn } from "@/lib/utils";

type Answer = {
  answer: string;
  sources: string[];
  usedAssistant: boolean;
};

/**
 * Ask anything about the material the learner brought. The answer comes from
 * their own text only, and says so plainly.
 */
export function MaterialSearch({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function ask(event: React.FormEvent) {
    event.preventDefault();
    const question = query.trim();
    if (question.length < 2) return;

    setError(null);
    setResult(null);
    startTransition(async () => {
      const response = await searchMaterialAction(question);
      if (!response.success) {
        setError(response.error ?? "We couldn't search your material.");
        return;
      }
      setResult({
        answer: response.answer ?? "",
        sources: response.sources ?? [],
        usedAssistant: response.usedAssistant ?? false,
      });
    });
  }

  return (
    <div className="w-full">
      <form onSubmit={ask} className="flex flex-col gap-2 sm:flex-row">
        <label className="relative block flex-1">
          <span className="sr-only">Ask a question about your material</span>
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={cn("input-control !pl-10", compact ? "!text-sm" : "!text-base")}
            placeholder="Ask anything about your material…"
            maxLength={300}
            dir="auto"
          />
        </label>
        <button
          type="submit"
          disabled={pending || query.trim().length < 2}
          className={cn("button-primary", compact ? "!min-h-10 !text-xs" : "!min-h-[3.1rem]")}
        >
          {pending ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Searching…
            </>
          ) : (
            <>
              <Sparkles size={16} /> Ask
            </>
          )}
        </button>
      </form>

      {error ? (
        <p className="mt-3 rounded-xl bg-danger-soft px-3.5 py-3 text-xs leading-5 text-danger">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="mt-4 animate-rise rounded-2xl border border-line bg-paper p-4">
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-mint text-pine">
              <BookMarked size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-soft">
                {result.answer}
              </p>

              {result.sources.length ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {result.sources.map((source) => (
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

              <p className="mt-3 text-[0.62rem] text-ink-faint">
                {result.usedAssistant
                  ? "Answered only from your own material."
                  : "Matched directly in your own material."}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
