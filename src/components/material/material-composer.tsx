"use client";

import { useState, useTransition } from "react";
import { BookPlus, Check, Info, Loader2, Sparkles } from "lucide-react";
import { createMaterialAction } from "@/lib/actions";
import { useApp } from "@/providers/app-provider";

const PLACEHOLDER = `Paste your notes, an article, a textbook excerpt, or a summary you want to understand.

Everything you add stays private to your account. It is turned into a few concepts and questions so you can actually test what you understood.`;

export function MaterialComposer() {
  const { refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await createMaterialAction({ title, body });
      if (!result.success) {
        setError(result.error ?? "We couldn't add that material.");
        return;
      }
      setTitle("");
      setBody("");
      setOpen(false);
      setMessage("Your material is saved. Your questions are being built now.");
      await refresh();
    });
  }

  if (!open) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)} className="button-primary w-full !min-h-[3.25rem]">
          <BookPlus size={17} /> Add my own material
        </button>
        {message ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-success">
            <Check size={13} /> {message}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-bold text-ink">What is it about?</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="input-control"
          placeholder="e.g. Photosynthesis from my biology class"
          maxLength={160}
          dir="auto"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-xs font-bold text-ink">Your material</span>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="input-control min-h-36 resize-y !text-sm leading-6 sm:min-h-44"
          placeholder={PLACEHOLDER}
          maxLength={20000}
          dir="auto"
        />
        <span className="mt-1.5 block text-[0.62rem] text-ink-faint">
          {body.trim().length} characters · at least 40
        </span>
      </label>

      {error ? (
        <p className="flex gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-[0.65rem] leading-5 text-danger">
          <Info size={14} className="mt-0.5 shrink-0" /> {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={pending || title.trim().length < 2 || body.trim().length < 40}
          className="button-primary flex-1 !min-h-[3.1rem]"
        >
          {pending ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Saving your material…
            </>
          ) : (
            <>
              <Sparkles size={16} /> Turn this into a session
            </>
          )}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="button-secondary !min-h-[3.1rem]">
          Cancel
        </button>
      </div>
      <p className="text-[0.62rem] leading-5 text-ink-faint">
        Your material is saved right away. The questions are built from it in the background, usually
        within a minute.
      </p>
    </div>
  );
}
