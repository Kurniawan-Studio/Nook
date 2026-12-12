"use client";

import Link from "next/link";
import { ArrowRight, BookPlus, Clock3, FileText, Sparkles } from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { MaterialRetryButton, materialNeedsRetry } from "@/components/material/material-retry-button";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

/**
 * The learner's own material: one row per piece of material they brought,
 * with the next concept to practise.
 */
export function MaterialsPanel() {
  const { materials } = useApp();
  const ready = materials.filter((material) => material.status === "ready");

  return (
    <section className="surface-raised rounded-[1.7rem] p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Your own material</p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold sm:text-3xl">
            What do you want to learn?
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            Every topic here comes from something you brought yourself.
          </p>
        </div>
        <Link href="/learn" className="button-secondary !min-h-10 !text-xs sm:!text-sm">
          <BookPlus size={15} /> Add material
        </Link>
      </div>

      {materials.length > 0 ? (
        <div className="mt-6 space-y-3 border-t border-line pt-5">
          {materials.map((material) => {
            const nextSkill =
              material.skills.find((skill) => skill.mastery < 50) ?? material.skills[0];
            const average = material.skills.length
              ? Math.round(
                  material.skills.reduce((sum, skill) => sum + skill.mastery, 0) /
                    material.skills.length,
                )
              : 0;

            return (
              <article
                key={material.id}
                className="rounded-2xl border border-line bg-paper p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint text-pine">
                      <FileText size={16} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 dir="auto" className="truncate text-sm font-bold text-ink">
                          {material.title}
                        </h3>
                        {material.status === "ready" ? (
                          <MasteryPill stage={average > 0 ? "learning" : "new"} />
                        ) : null}
                      </div>
                      <p className="mt-1 text-[0.68rem] text-ink-faint">
                        {material.status === "ready"
                          ? `${material.skills.length} concepts · ${average}% understood`
                          : material.status === "failed"
                            ? material.note ?? "Questions could not be built yet."
                            : "Building your questions…"}
                      </p>
                    </div>
                  </div>
                  {material.status === "ready" && nextSkill ? (
                    <Link href={`/material/${nextSkill.id}`} className="button-secondary !min-h-9 !text-xs">
                      {nextSkill.mastery > 0 ? "Continue" : "Start"} <ArrowRight size={14} />
                    </Link>
                  ) : null}
                  {materialNeedsRetry(material) ? (
                    <MaterialRetryButton materialId={material.id} />
                  ) : null}
                </div>

                {material.status === "ready" && material.skills.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {material.skills.map((skill) => (
                      <Link
                        key={skill.id}
                        href={`/material/${skill.id}`}
                        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-canvas/70 px-3 py-2 text-[0.68rem] font-bold text-ink-soft transition-colors hover:border-sage hover:text-pine"
                      >
                        <span dir="auto" className="truncate">
                          {skill.title}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[0.6rem]",
                            skill.mastery > 0 ? "text-pine" : "text-ink-faint",
                          )}
                        >
                          {skill.mastery}%
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center">
          <p className="text-sm font-bold text-ink">Nothing here yet</p>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-ink-faint">
            Add the notes, article or summary you want to understand. It becomes concepts and
            questions you can practise.
          </p>
          <Link href="/learn" className="button-secondary mt-4 !min-h-10 !text-xs">
            <BookPlus size={14} /> Add my first material
          </Link>
        </div>
      )}

      {ready.length > 0 ? (
        <p className="mt-5 flex items-center gap-1.5 text-[0.65rem] text-ink-faint">
          <Sparkles size={12} className="text-pine" /> Every question comes from your own material.
        </p>
      ) : null}
    </section>
  );
}

export function MaterialNextStep() {
  const { materials } = useApp();
  const material = materials.find((item) => item.status === "ready");
  const skill = material?.skills.find((item) => item.mastery < 50) ?? material?.skills[0];
  if (!material || !skill) return null;

  return (
    <Link
      href={`/material/${skill.id}`}
      className="group mt-5 flex items-center justify-between gap-4 rounded-2xl border border-pine/15 bg-mint-soft px-4 py-3.5 transition-colors hover:border-pine/30"
    >
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[0.62rem] font-bold uppercase tracking-[0.1em] text-pine">
          <Clock3 size={12} /> Continue where you stopped
        </span>
        <span dir="auto" className="mt-1 block truncate text-sm font-bold text-ink">
          {skill.title}
        </span>
        <span dir="auto" className="mt-0.5 block truncate text-[0.68rem] text-ink-faint">
          {material.title}
        </span>
      </span>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-pine text-white">
        <ArrowRight size={16} />
      </span>
    </Link>
  );
}
