"use client";

import { useState, useTransition } from "react";
import { Loader2, Pencil, Save, Trash2, X } from "lucide-react";
import { deleteMaterialAction, updateMaterialAction } from "@/lib/actions";
import type { LearningMaterial } from "@/lib/types";
import { useApp } from "@/providers/app-provider";

/**
 * Managing one material: change it, or remove it. Both buttons sit right
 * under the material, in plain sight, with a clear label.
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
      setMessage("Saved. Your questions are being written again now.");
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
            className="button-primary flex-1 !min-h-12 !text-sm"
          >
            {pending ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save size={16} /> Save & rebuild
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode("idle")}
            className="button-secondary !min-h-12 !text-sm"
          >
            <X size={15} /> Cancel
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
            className="button-primary !min-h-12 !text-sm !bg-danger !text-white"
          >
            {pending ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Deleting…
              </>
            ) : (
              <>
                <Trash2 size={16} /> Delete this material
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMode("idle")}
            className="button-secondary !min-h-12 !text-sm"
          >
            Keep it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
      <button
        type="button"
        onClick={startEditing}
        className="inline-flex !min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line-strong bg-paper px-4 text-xs font-bold text-ink transition-colors hover:border-sage hover:text-pine sm:flex-none"
      >
        <Pencil size={14} /> Edit
      </button>
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setError(null);
          setMode("delete");
        }}
        className="inline-flex !min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line-strong bg-paper px-4 text-xs font-bold text-ink transition-colors hover:border-danger/50 hover:text-danger sm:flex-none"
      >
        <Trash2 size={14} /> Delete
      </button>
      {message ? <span className="text-[0.65rem] font-semibold text-pine">{message}</span> : null}
    </div>
  );
}
