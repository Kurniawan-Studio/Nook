"use client";

import Link from "next/link";
import { useTransition } from "react";
import {
  ArrowRight,
  ChevronRight,
  FileText,
  Loader2,
  Wand2,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { MaterialComposer } from "@/components/material/material-composer";
import { MaterialManager } from "@/components/material/material-manager";
import { MaterialRetryButton, materialNeedsRetry } from "@/components/material/material-retry-button";
import { MaterialStudio } from "@/components/material/material-studio";
import { extendMaterialAction } from "@/lib/actions";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

export function LearnClient() {
  const { materials, refresh } = useApp();
  const readyCount = materials.filter((material) => material.status === "ready").length;

  return (
    <div className="container-page py-7 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Ask</p>
        <h1 className="mt-2 font-display text-3xl font-medium sm:text-4xl lg:text-5xl">
          What do you want to learn?
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Ask a question and we write your own material for it: the explanation, the concepts, and
          the questions — in the language you asked in.
        </p>
      </header>

      <section className="surface-raised mt-6 rounded-[1.7rem] p-5 sm:p-8">
        <MaterialStudio />
      </section>

      <section className="mt-6 rounded-[1.7rem] border border-line bg-paper/70 p-5 sm:p-6">
        <h2 className="font-display text-xl font-semibold sm:text-2xl">
          Or bring your own text
        </h2>
        <p className="mt-1.5 text-xs leading-5 text-ink-faint">
          Paste notes, an article or a summary. It becomes concepts and questions the same way.
        </p>
        <div className="mt-4">
          <MaterialComposer />
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Your library</p>
            <h2 className="mt-1.5 font-display text-2xl font-semibold sm:text-3xl">
              {readyCount > 0
                ? `${readyCount} ${readyCount === 1 ? "material" : "materials"} ready`
                : "Your material"}
            </h2>
          </div>
        </div>

        {materials.length === 0 ? (
          <div className="surface mt-5 rounded-[1.5rem] px-5 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine">
              <FileText size={20} />
            </span>
            <h3 className="mt-4 font-display text-2xl font-semibold">Nothing here yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-faint">
              Ask your first question above. The answer becomes material you can practise.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {materials.map((material) => (
              <MaterialCard key={material.id} material={material} onChanged={refresh} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * One piece of material with every action on it, in plain sight: start, make
 * more, change, delete.
 */
function MaterialCard({
  material,
  onChanged,
}: {
  material: ReturnType<typeof useApp>["materials"][number];
  onChanged: () => Promise<void>;
}) {
  const nextSkill =
    material.skills.find((skill) => skill.mastery < 90) ?? material.skills[0];
  const average = material.skills.length
    ? Math.round(
        material.skills.reduce((sum, skill) => sum + skill.mastery, 0) /
          material.skills.length,
      )
    : 0;
  const [extending, startExtending] = useTransition();

  function makeMore() {
    startExtending(async () => {
      await extendMaterialAction(material.id);
      await onChanged();
    });
  }

  return (
    <article className="surface flex flex-col rounded-[1.5rem] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-mint text-pine">
          <FileText size={18} />
        </span>
        {material.status === "ready" ? (
          <MasteryPill stage={average > 0 ? "learning" : "new"} />
        ) : null}
        {material.status === "pending" ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-[0.65rem] font-bold text-ink-faint">
            <Loader2 size={12} className="animate-spin" /> Writing
          </span>
        ) : null}
      </div>

      <h3 dir="auto" className="mt-4 break-words font-display text-xl font-semibold sm:text-2xl">
        {material.title}
      </h3>
      <p className="mt-1.5 text-xs leading-5 text-ink-soft">
        {material.status === "ready"
          ? `${material.skills.length} concepts · ${average}% understood`
          : material.status === "failed"
            ? material.note ?? "Could not be built yet."
            : "Your explanation, concepts and questions are on their way."}
      </p>

      {material.status === "ready" && material.skills.length > 0 ? (
        <div className="mt-4 space-y-1.5">
          {material.skills.map((skill) => (
            <Link
              key={skill.id}
              href={`/material/${skill.id}`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5 transition-colors hover:border-sage hover:bg-mint-soft"
            >
              <span dir="auto" className="min-w-0">
                <span className="block truncate text-xs font-bold text-ink group-hover:text-pine-dark">
                  {skill.title}
                </span>
                {skill.summary ? (
                  <span
                    dir="auto"
                    className="mt-0.5 block truncate text-[0.62rem] text-ink-faint"
                  >
                    {skill.summary}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span
                  className={cn(
                    "font-mono text-[0.62rem] font-bold",
                    skill.mastery > 0 ? "text-pine" : "text-ink-faint",
                  )}
                >
                  {skill.mastery}%
                </span>
                <ChevronRight size={14} className="text-ink-faint" />
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      {/* Every action, visible. Nothing hides in a corner. */}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {material.status === "ready" && nextSkill ? (
          <Link
            href={`/material/${nextSkill.id}`}
            className="button-primary flex-1 !min-h-12 !text-sm"
          >
            {nextSkill.mastery > 0 ? "Continue learning" : "Start learning"}{" "}
            <ArrowRight size={16} />
          </Link>
        ) : null}

        {material.status === "ready" ? (
          <button
            type="button"
            onClick={makeMore}
            disabled={extending}
            className="button-secondary !min-h-12 !px-4 !text-sm"
          >
            {extending ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Writing more…
              </>
            ) : (
              <>
                <Wand2 size={15} /> Make it deeper
              </>
            )}
          </button>
        ) : null}

        {materialNeedsRetry(material) ? (
          <MaterialRetryButton materialId={material.id} />
        ) : null}
      </div>

      <MaterialManager material={material} />
    </article>
  );
}
