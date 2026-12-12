"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  FileText,
  Loader2,
  Search,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { MaterialComposer } from "@/components/material/material-composer";
import { MaterialManager } from "@/components/material/material-manager";
import { MaterialRetryButton, materialNeedsRetry } from "@/components/material/material-retry-button";
import { MaterialSearch } from "@/components/material/material-search";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

export function LearnClient() {
  const { materials } = useApp();
  const readyCount = materials.filter((material) => material.status === "ready").length;

  return (
    <div className="container-page py-7 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Your own material</p>
        <h1 className="mt-2 font-display text-3xl font-medium sm:text-4xl lg:text-5xl">
          What do you want to learn?
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Paste your notes, an article, or a summary. It becomes concepts and questions — in the
          language you wrote it, and private to you.
        </p>
      </header>

      <section className="surface-raised mt-6 rounded-[1.5rem] p-5 sm:mt-8 sm:rounded-[1.7rem] sm:p-8">
        <MaterialComposer />
      </section>

      {materials.length > 0 ? (
        <section className="mt-6 rounded-[1.5rem] border border-line bg-paper/70 p-5 sm:mt-8 sm:rounded-[1.7rem] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Ask your material</p>
              <h2 className="mt-1.5 font-display text-xl font-semibold sm:text-2xl">
                Search everything you have added
              </h2>
            </div>
            <Search size={18} className="text-pine" />
          </div>
          <p className="mt-2 text-xs leading-5 text-ink-faint">
            The answer comes only from your own text. Nothing else is consulted.
          </p>
          <div className="mt-4">
            <MaterialSearch />
          </div>
        </section>
      ) : null}

      {materials.length === 0 ? (
        <section className="mt-8">
          <div className="surface rounded-[1.5rem] px-5 py-12 text-center sm:px-6">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine">
              <Compass size={20} />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold">Nothing here yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-faint">
              Add the material you want to understand. You will get concepts and questions built
              only from what you pasted.
            </p>
          </div>
        </section>
      ) : (
        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Your material</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold sm:text-3xl">
                {readyCount > 0
                  ? `${readyCount} ${readyCount === 1 ? "material" : "materials"} ready`
                  : "Your material"}
              </h2>
            </div>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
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
                  className="surface flex flex-col rounded-[1.5rem] p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-mint text-pine">
                      <FileText size={18} />
                    </span>
                    {material.status === "ready" ? (
                      <MasteryPill stage={average > 0 ? "learning" : "new"} />
                    ) : null}
                    {material.status === "pending" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-[0.65rem] font-bold text-ink-faint">
                        <Loader2 size={12} className="animate-spin" /> Building
                      </span>
                    ) : null}
                  </div>

                  <h3
                    dir="auto"
                    className="mt-4 break-words font-display text-xl font-semibold sm:text-2xl"
                  >
                    {material.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-ink-soft">
                    {material.status === "ready"
                      ? `${material.skills.length} concepts · ${average}% understood`
                      : material.status === "failed"
                        ? material.note ?? "Questions could not be built yet."
                        : "Your questions are being built from this material."}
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

                  {material.status === "ready" && nextSkill ? (
                    <Link
                      href={`/material/${nextSkill.id}`}
                      className="button-secondary mt-4 w-full !min-h-11 !text-xs sm:mt-5 sm:w-auto"
                    >
                      {nextSkill.mastery > 0 ? "Continue" : "Start"} <ArrowRight size={14} />
                    </Link>
                  ) : null}

                  {materialNeedsRetry(material) ? (
                    <div className="mt-4 sm:mt-5">
                      <MaterialRetryButton materialId={material.id} />
                    </div>
                  ) : null}

                  <MaterialManager material={material} />
                </article>
              );
            })}
          </div>
        </section>
      )}

      <p className="mt-8 flex items-center gap-2 text-xs text-ink-faint">
        <BookOpen size={14} className="shrink-0 text-pine" />
        Everything you add stays private to your account.
      </p>
    </div>
  );
}
