"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  FileText,
  Search,
  Sparkles,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { MaterialComposer } from "@/components/material/material-composer";
import { MaterialRetryButton, materialNeedsRetry } from "@/components/material/material-retry-button";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

export function LearnClient() {
  const { materials, dashboard } = useApp();
  const [query, setQuery] = useState("");

  const ready = useMemo(
    () => materials.filter((material) => material.status === "ready"),
    [materials],
  );

  const filtered = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    if (!normalized) return materials;
    return materials.filter((material) =>
      material.title.toLowerCase().includes(normalized) ||
      material.skills.some((skill) => skill.title.toLowerCase().includes(normalized)),
    );
  }, [materials, query]);

  const readyTopics = dashboard.paths.flatMap((path) =>
    path.skills.map((skill) => ({ path, skill })),
  );

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Your own material</p>
        <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">
          What do you want to learn?
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Bring your own notes, an article, or a summary. We turn it into concepts and questions so
          you can test what you really understood.
        </p>
      </header>

      <section className="surface-raised mt-8 rounded-[1.7rem] p-6 sm:p-8">
        <MaterialComposer />
      </section>

      {materials.length > 0 ? (
        <section className="mt-10">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="eyebrow">Your material</p>
              <h2 className="mt-1.5 font-display text-3xl font-semibold">
                {ready.length > 0
                  ? `${ready.length} ${ready.length === 1 ? "material" : "materials"} ready to practise`
                  : "Your material"}
              </h2>
            </div>
            <label className="relative block sm:w-64">
              <span className="sr-only">Search your material</span>
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="input-control !pl-10"
                placeholder="Search your material"
              />
            </label>
          </div>

          {filtered.length ? (
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {filtered.map((material) => {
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
                    className="surface flex flex-col rounded-[1.5rem] p-6 transition-all hover:-translate-y-1 hover:shadow-lifted"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="grid size-12 place-items-center rounded-2xl bg-mint text-pine">
                        <FileText size={20} />
                      </span>
                      {material.status === "ready" ? (
                        <MasteryPill stage={average > 0 ? "learning" : "new"} />
                      ) : null}
                    </div>

                    <h3 className="mt-5 font-display text-2xl font-semibold">{material.title}</h3>
                    <p className="mt-2 flex-1 text-xs leading-5 text-ink-soft">
                      {material.status === "ready"
                        ? `${material.skills.length} concepts · ${average}% understood`
                        : material.status === "failed"
                          ? material.note ?? "Questions could not be built yet."
                          : "Building your questions…"}
                    </p>

                    {material.status === "ready" && material.skills.length > 0 ? (
                      <div className="mt-5 space-y-2">
                        {material.skills.map((skill) => (
                          <Link
                            key={skill.id}
                            href={`/material/${skill.id}`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5 transition-colors hover:border-sage hover:bg-mint-soft"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-bold text-ink group-hover:text-pine-dark">
                                {skill.title}
                              </span>
                              {skill.summary ? (
                                <span className="mt-0.5 block truncate text-[0.62rem] text-ink-faint">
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
                        className="button-secondary mt-5 !min-h-10 !text-xs"
                      >
                        {nextSkill.mastery > 0 ? "Continue" : "Start"} <ArrowRight size={14} />
                      </Link>
                    ) : null}

                    {materialNeedsRetry(material) ? (
                      <div className="mt-5">
                        <MaterialRetryButton materialId={material.id} />
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="surface mt-6 rounded-[1.5rem] px-6 py-14 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine">
                <Compass size={20} />
              </span>
              <h3 className="mt-4 font-display text-2xl font-semibold">Nothing matches that search</h3>
              <p className="mt-2 text-sm text-ink-faint">
                Try another word, or add new material above.
              </p>
              <button onClick={() => setQuery("")} className="button-secondary mt-5">
                Clear search
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="mt-10">
          <div className="surface rounded-[1.5rem] px-6 py-14 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine">
              <BookOpen size={20} />
            </span>
            <h3 className="mt-4 font-display text-2xl font-semibold">Nothing here yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-faint">
              Add the material you want to understand. We will build concepts and questions from it,
              and you can start practising right away.
            </p>
          </div>
        </section>
      )}

      {readyTopics.length > 0 ? (
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Also available</p>
              <h2 className="mt-1.5 font-display text-3xl font-semibold">Ready-made topics</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[0.65rem] text-ink-faint">
              <Sparkles size={12} className="text-pine" /> Your own material always comes first
            </span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {readyTopics.map(({ path, skill }) => (
              <Link
                key={skill.id}
                href={`/session/${skill.id}`}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3.5 transition-colors hover:border-sage hover:bg-mint-soft"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-ink group-hover:text-pine-dark">
                    {skill.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[0.62rem] text-ink-faint">
                    {path.shortTitle}
                  </span>
                </span>
                <span className="font-mono text-[0.62rem] font-bold text-ink-faint">
                  {skill.mastery}%
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
