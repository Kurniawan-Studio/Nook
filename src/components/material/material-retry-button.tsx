"use client";

import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { rebuildMaterialAction } from "@/lib/actions";
import { useApp } from "@/providers/app-provider";

/** True when the questions are missing and should be built again. */
export function materialNeedsRetry(material: { status: string; createdAt: string }) {
  if (material.status === "failed") return true;
  if (material.status !== "pending") return false;
  const created = Date.parse(material.createdAt);
  return Number.isFinite(created) && Date.now() - created > 2 * 60_000;
}

/** Rebuilds the questions for a material that could not be finished. */
export function MaterialRetryButton({ materialId }: { materialId: string }) {
  const { refresh } = useApp();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className="button-secondary !min-h-9 !text-xs"
      onClick={() =>
        startTransition(async () => {
          await rebuildMaterialAction(materialId);
          await refresh();
        })
      }
    >
      <RefreshCw size={13} className={pending ? "animate-spin" : undefined} />
      {pending ? "Working…" : "Try again"}
    </button>
  );
}
