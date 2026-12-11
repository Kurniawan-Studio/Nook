"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, Clock3, FileText, Sparkles } from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { MaterialComposer } from "@/components/material/material-composer";
import { MaterialRetryButton, materialNeedsRetry } from "@/components/material/material-retry-button";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

export function MaterialsPanel() {
  const { materials } = useApp();
  const ready = materials.filter((material) => material.status === "ready");

  return (
    <section className="surface-raised rounded-[1.7rem] p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Your own material</p>
          <h2 className="mt-1.5 font-display text-3xl font-semibold">What do you want to learn?</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            Bring your own notes or article. We turn it into concepts and questions so you can test what
            you really understood.
          </p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint text-pine">
          <FileText size={20} />
        </span>
      </div>

      <div className="mt-6">
        <MaterialComposer />
      </div>

      {materials.length > 0 ? (
        <div className="mt-8 space-y-3 border-t border-line pt-6">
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
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-bold text-ink">{material.title}</h3>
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
                        className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas/70 px-3 py-2 text-[0.68rem] font-bold text-ink-soft transition-colors hover:border-sage hover:text-pine"
                      >
                        {skill.title}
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
        <p className="mt-6 flex items-center gap-2 text-xs text-ink-faint">
          <BookOpen size={14} /> Nothing here yet. Add your first material to begin.
        </p>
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
        <span className="mt-1 block truncate text-sm font-bold text-ink">{skill.title}</span>
        <span className="mt-0.5 block truncate text-[0.68rem] text-ink-faint">{material.title}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-pine" />
    </Link>
  );
}
