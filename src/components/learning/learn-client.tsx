"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Circle,
  Clock3,
  Compass,
  Lock,
  Search,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { PathIcon } from "@/components/path-icon";
import { EmptyState } from "@/components/empty-state";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

export function LearnClient() {
  const { dashboard } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All paths");
  const activePath = dashboard.paths[0];
  const categories = ["All paths", ...new Set(dashboard.paths.map((path) => path.category))];
  const filteredPaths = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    return dashboard.paths.filter((path) => {
      const matchesCategory = category === "All paths" || path.category === category;
      const matchesQuery =
        !normalized ||
        path.title.toLowerCase().includes(normalized) ||
        path.description.toLowerCase().includes(normalized) ||
        path.skills.some((skill) => skill.title.toLowerCase().includes(normalized));
      return matchesCategory && matchesQuery;
    });
  }, [category, dashboard.paths, query]);

  if (!activePath) {
    return (
      <div className="container-page py-10 sm:py-14">
        <h1 className="font-display text-4xl font-medium sm:text-5xl">Learn</h1>
        <EmptyState
          title="No topics available yet."
          copy="New learning paths are being prepared. They will show up here as soon as they are ready."
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Learning library</p>
        <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">Choose what to understand next.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Follow a structured path or choose any concept. NOOK will meet you at the right level and adjust as your understanding grows.
        </p>
      </header>

      <section className="surface-raised relative mt-9 overflow-hidden rounded-[1.7rem] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-mint/55 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow">Continue learning</span>
              <MasteryPill stage={activePath.skills.find((skill) => skill.id === activePath.nextSkillId)?.stage ?? "learning"} />
            </div>
            <h2 className="mt-4 font-display text-4xl font-medium">{activePath.title}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">{activePath.description}</p>
            <div className="mt-6 flex flex-wrap gap-5 text-xs font-semibold text-ink-faint">
              <span className="inline-flex items-center gap-1.5"><Target size={13} className="text-pine" /> {activePath.mastery}% average mastery</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 size={13} className="text-pine" /> {activePath.estimatedMinutes} min next session</span>
              <span className="inline-flex items-center gap-1.5"><Sparkles size={13} className="text-pine" /> Difficulty adapts to you</span>
            </div>
          </div>
          <Link href={`/session/${activePath.nextSkillId}`} className="button-primary whitespace-nowrap">
            Continue path <ArrowRight size={16} />
          </Link>
        </div>
        <div className="relative mt-8 border-t border-line pt-7">
          <div className="mb-5 flex items-center justify-between">
            <p className="text-xs font-bold text-ink">Your path map</p>
            <p className="text-[0.65rem] text-ink-faint">Skills unlock as you build understanding</p>
          </div>
          <div className="grid gap-3 md:grid-cols-5">
            {activePath.skills.map((skill, index) => {
              const unlocked = index === 0 || activePath.skills.findIndex((item) => item.id === skill.prerequisites[0]) < index;
              const current = skill.id === activePath.nextSkillId;
              return (
                <Link
                  key={skill.id}
                  href={unlocked ? `/session/${skill.id}` : "#"}
                  aria-disabled={!unlocked}
                  className={cn(
                    "group relative rounded-2xl border p-4 transition-all",
                    current
                      ? "border-pine/25 bg-mint shadow-sm"
                      : "border-line bg-paper hover:border-sage",
                    !unlocked && "pointer-events-none opacity-55",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn(
                      "grid size-7 place-items-center rounded-full text-[0.65rem] font-bold",
                      skill.mastery >= 75 ? "bg-pine text-white" : skill.mastery > 0 ? "bg-mint text-pine-dark" : "bg-canvas text-ink-faint",
                    )}>
                      {skill.mastery >= 75 ? <Check size={13} /> : unlocked ? index + 1 : <Lock size={11} />}
                    </span>
                    <span className="font-mono text-[0.62rem] font-bold text-ink-faint">{skill.mastery}%</span>
                  </div>
                  <p className="mt-4 text-xs font-bold leading-5 text-ink">{skill.shortTitle}</p>
                  <p className="mt-1 line-clamp-2 text-[0.65rem] leading-4 text-ink-faint">{skill.description}</p>
                  {current && <span className="absolute -bottom-2 left-1/2 size-3 -translate-x-1/2 rotate-45 border-b border-r border-pine/25 bg-mint" />}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow">Explore</p>
            <h2 className="mt-1.5 font-display text-3xl font-semibold">Learning paths</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative block sm:w-64">
              <span className="sr-only">Search learning paths</span>
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="input-control !pl-10"
                placeholder="Search a concept or skill"
              />
            </label>
            <label className="relative block sm:w-48">
              <span className="sr-only">Filter by category</span>
              <SlidersHorizontal size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="input-control appearance-none !pl-10">
                {categories.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
        </div>

        {filteredPaths.length ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPaths.map((path) => {
              const tint = {
                forest: "bg-pine text-white",
                sage: "bg-mint text-pine-dark",
                sand: "bg-sand text-ink",
                slate: "bg-slate text-ink",
              }[path.color];
              const nextSkill = path.skills.find((skill) => skill.id === path.nextSkillId) ?? path.skills[0];
              return (
                <article key={path.id} className="surface group flex flex-col rounded-[1.5rem] p-6 transition-all hover:-translate-y-1 hover:shadow-lifted">
                  <div className="flex items-start justify-between gap-4">
                    <span className={cn("grid size-12 place-items-center rounded-2xl", tint)}>
                      <PathIcon name={path.icon} size={21} strokeWidth={1.8} />
                    </span>
                    <span className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[0.62rem] font-bold text-ink-faint">{path.category}</span>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-semibold">{path.title}</h3>
                  <p className="mt-2 flex-1 text-xs leading-5 text-ink-soft">{path.description}</p>
                  <div className="mt-6 flex items-center justify-between text-[0.65rem] font-semibold text-ink-faint">
                    <span>{path.skills.length} skills</span>
                    <span>{path.mastery}% mastery</span>
                  </div>
                  <div className="progress-track mt-2">
                    <div className="progress-fill" style={{ width: `${path.progress}%` }} />
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                    <div>
                      <p className="text-[0.6rem] font-bold uppercase tracking-[0.1em] text-ink-faint">Next concept</p>
                      <p className="mt-1 text-xs font-bold text-ink">{nextSkill.title}</p>
                    </div>
                    <Link href={`/session/${nextSkill.id}`} className="button-ghost !bg-mint-soft !text-pine">
                      {path.progress > 0 ? "Resume" : "Start"} <ChevronRight size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="surface mt-6 rounded-[1.5rem] px-6 py-16 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine"><Compass size={20} /></span>
            <h3 className="mt-4 font-display text-2xl font-semibold">No matching concept yet</h3>
            <p className="mt-2 text-sm text-ink-faint">Try a broader search or explore another category.</p>
            <button onClick={() => { setQuery(""); setCategory("All paths"); }} className="button-secondary mt-5">Clear filters</button>
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-3">
        {[
          { icon: BookOpen, title: "Learn one concept", copy: "A short session focused on one skill and one clear objective." },
          { icon: Compass, title: "Explore a path", copy: "Follow a carefully sequenced route from foundations to mastery." },
          { icon: Circle, title: "Review what’s fuzzy", copy: "Return to concepts where your confidence—not activity—was low." },
        ].map((item) => (
          <article key={item.title} className="rounded-2xl border border-dashed border-line-strong bg-paper/40 p-5">
            <item.icon size={18} className="text-pine" />
            <h3 className="mt-4 text-sm font-bold">{item.title}</h3>
            <p className="mt-1.5 text-xs leading-5 text-ink-faint">{item.copy}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
