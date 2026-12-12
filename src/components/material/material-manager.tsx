"use client";

import { useState, useTransition } from "react";
import { Loader2, Pencil, Save, Trash2, X } from "lucide-react";
import { deleteMaterialAction, updateMaterialAction } from "@/lib/actions";
import type { LearningMaterial } from "@/lib/types";
import { useApp } from "@/providers/app-provider";

/**
 * Managing one material: change it, or remove it. Both actions keep the
 * material private to its owner and rebuild what depends on it.
 */
export function MaterialManager({ material }: { material: LearningMaterial }) {
  const { refresh } = useApp();
  const [mode, setMode] = useState<"idle" | "edit" | "delete">("idle");
  const [title, setTitle] = useState(material.title);
  const [body, setBody] = useState(material.body);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function startEditing() {
    setTitle(material.title);
    setBody(material.body);
    setMessage(null);
    setError(null);
    setMode("edit");
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateMaterialAction(material.id, { title, body });
      if (!result.success) {
        setError(result.error ?? "We couldn't save your changes.");
        return;
      }
      setMode("idle");
      setMessage("Saved. Your questions are being built again now.");
      await refresh();
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteMaterialAction(material.id);
      if (!result.success) {
        setError(result.error ?? "We couldn't delete that material.");
        return;
      }
      setMode("idle");
      await refresh();
    });
  }

  if (mode === "edit") {
    return (
      <div className="mt-4 rounded-2xl border border-line bg-canvas/70 p-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink">Title</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="input-control"
            maxLength={160}
            dir="auto"
          />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs font-bold text-ink">Your material</span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="input-control min-h-36 resize-y !text-sm leading-6"
            maxLength={20000}
            dir="auto"
          />
        </label>

        {error ? (
          <p className="mt-3 rounded-xl bg-danger-soft px-3.5 py-3 text-xs leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <p className="mt-3 text-[0.65rem] leading-5 text-ink-faint">
          Saving replaces the old questions with new ones built from this text. Your progress for
          this material starts over.
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={save}
            disabled={pending || title.trim().length < 2 || body.trim().length < 40}
            className="button-primary flex-1 !min-h-11 !text-xs"
          >
            {pending ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save size={15} /> Save & rebuild
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode("idle")}
            className="button-secondary !min-h-11 !text-xs"
          >
            <X size={14} /> Cancel
          </button>
        </div>
      </div>
    );
  }

  if (mode === "delete") {
    return (
      <div className="mt-4 rounded-2xl border border-danger/30 bg-danger-soft/60 p-4">
        <p className="text-xs font-bold text-ink">
          Delete “{material.title}” and everything built from it?
        </p>
        <p className="mt-1.5 text-[0.65rem] leading-5 text-ink-faint">
          Its concepts, questions and progress are removed for good. This cannot be undone.
        </p>

        {error ? (
          <p className="mt-3 rounded-xl bg-white/70 px-3.5 py-3 text-xs leading-5 text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="button-primary !min-h-11 !text-xs !bg-danger !text-white"
          >
            {pending ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Deleting…
              </>
            ) : (
              <>
                <Trash2 size={15} /> Delete this material
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode("idle")}
            className="button-secondary !min-h-11 !text-xs"
          >
            Keep it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0">
      <button
        type="button"
        onClick={startEditing}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[0.65rem] font-bold text-ink-soft transition-colors hover:border-sage hover:text-pine"
      >
        <Pencil size={12} /> Edit
      </button>
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setError(null);
          setMode("delete");
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[0.65rem] font-bold text-ink-soft transition-colors hover:border-danger/40 hover:text-danger"
      >
        <Trash2 size={12} /> Delete
      </button>
      {message ? <span className="text-[0.65rem] font-semibold text-pine">{message}</span> : null}
    </div>
  );
}
