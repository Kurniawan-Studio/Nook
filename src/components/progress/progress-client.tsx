"use client";

import Link from "next/link";
import {
  Anchor,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Brain,
  Check,
  Clock3,
  Compass,
  Crown,
  FileText,
  Lightbulb,
  Layers3,
  RotateCcw,
  Route,
  Sprout,
  Sparkles,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { PathIcon } from "@/components/path-icon";
import { MasteryChart } from "@/components/progress/mastery-chart";
import { stageForMastery } from "@/lib/learning-engine";
import { useApp } from "@/providers/app-provider";
import { cn, formatRelativeDate } from "@/lib/utils";

const achievementIcons = {
  seed: Sprout,
  compass: Compass,
  spark: Sparkles,
  layers: Layers3,
  anchor: Anchor,
  crown: Crown,
};

export function ProgressClient() {
  const { dashboard, materials } = useApp();
  const allSkills = dashboard.paths.flatMap((path) => path.skills.map((skill) => ({ ...skill, path })));
  const materialSkills = materials.flatMap((material) =>
    material.skills.map((skill) => ({ ...skill, material })),
  );
  const tracked = [...materialSkills, ...allSkills];
  const averageMastery = tracked.length
    ? Math.round(tracked.reduce((sum, skill) => sum + skill.mastery, 0) / tracked.length)
    : 0;
  const independentSkills = tracked.filter((skill) => skill.mastery >= 50).length;
  const totalMinutes = dashboard.weeklyActivity.reduce((sum, day) => sum + day.minutes, 0);
  const correctionCount = dashboard.recentEvents.filter((event) => event.kind === "correction").length;
  const earnedCount = dashboard.achievements.filter((achievement) => achievement.earned).length;

  const nextMaterialSkill = materialSkills.find((skill) => skill.mastery < 90);
  const nextCatalogueSkill =
    dashboard.paths
      .flatMap((path) => path.skills)
      .find((skill) => skill.id === dashboard.paths[0]?.nextSkillId) ?? allSkills[0];
  const nextHref = nextMaterialSkill
    ? `/material/${nextMaterialSkill.id}`
    : nextCatalogueSkill
      ? `/session/${nextCatalogueSkill.id}`
      : null;
  const nextLabel = nextMaterialSkill ? nextMaterialSkill.title : nextCatalogueSkill?.title;

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="eyebrow">Your progress</p>
          <h1 className="mt-2 text-balance font-display text-4xl font-medium sm:text-5xl">
            Understanding you can point to.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
            Progress here comes from demonstrations of understanding. There is no leaderboard to climb and nothing you can lose by resting.
          </p>
        </div>
        {nextHref && nextLabel ? (
          <Link href={nextHref} className="button-primary self-start">
            Practice {nextLabel} <ArrowRight size={16} />
          </Link>
        ) : null}
      </header>

      <section className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Average mastery", value: `${averageMastery}%`, detail: "Across your material", icon: TrendingUp },
          { label: "Independent or better", value: `${independentSkills}`, detail: `of ${tracked.length} tracked ideas`, icon: Brain },
          { label: "Focused time", value: `${totalMinutes}m`, detail: "This week", icon: Clock3 },
          { label: "Useful corrections", value: `${correctionCount}`, detail: "Misconceptions clarified", icon: RotateCcw },
        ].map((metric) => (
          <article key={metric.label} className="surface rounded-2xl p-5">
            <div className="flex items-start justify-between">
              <span className="grid size-9 place-items-center rounded-xl bg-mint text-pine"><metric.icon size={16} /></span>
              <span className="font-mono text-[0.62rem] font-bold text-ink-faint">LIVE</span>
            </div>
            <p className="mt-6 font-display text-3xl font-semibold">{metric.value}</p>
            <p className="mt-1 text-xs font-bold text-ink">{metric.label}</p>
            <p className="mt-1 text-[0.65rem] text-ink-faint">{metric.detail}</p>
          </article>
        ))}
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <MasteryChart week={dashboard.weeklyActivity} />
        </article>

        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Personal bests</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Worth noticing</h2>
            </div>
            <Award size={18} className="text-pine" />
          </div>
          <div className="mt-6 space-y-3">
            {[
              { icon: Clock3, value: dashboard.personalBest.value, label: dashboard.personalBest.label, note: dashboard.personalBest.detail },
              { icon: Compass, value: `${independentSkills}`, label: "Reached independent", note: "Demonstrated repeatedly" },
              { icon: Sparkles, value: `${averageMastery}%`, label: "Best mastery estimate", note: "Your own trajectory" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3.5 rounded-2xl border border-line bg-canvas/55 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-paper text-pine"><item.icon size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-semibold">{item.value}</p>
                  <p className="text-[0.68rem] font-bold text-ink">{item.label}</p>
                </div>
                <p className="max-w-[9rem] text-right text-[0.6rem] font-semibold text-ink-faint">{item.note}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 flex items-center gap-2 text-[0.65rem] leading-5 text-ink-faint">
            <Check size={12} className="shrink-0 text-pine" /> Personal bests are noticed, never required.
          </p>
        </article>
      </section>

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Skill progression</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Where you’re building depth</h2>
            </div>
            <Link href="/learn" className="button-ghost">Open my material <ArrowRight size={14} /></Link>
          </div>

          <div className="mt-7 space-y-7">
            {materials
              .filter((material) => material.status === "ready")
              .map((material) => (
                <div key={material.id}>
                  <div className="flex items-center gap-3">
                    <span className="grid size-8 place-items-center rounded-lg border border-line bg-canvas text-pine">
                      <FileText size={14} />
                    </span>
                    <div className="flex-1">
                      <p className="text-xs font-bold text-ink">{material.title}</p>
                      <p className="text-[0.6rem] text-ink-faint">Your own material</p>
                    </div>
                    <p className="font-mono text-[0.62rem] font-bold text-ink-faint">
                      {material.skills.length
                        ? `${Math.round(
                            material.skills.reduce((sum, skill) => sum + skill.mastery, 0) /
                              material.skills.length,
                          )}% avg.`
                        : "—"}
                    </p>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {material.skills.map((skill) => (
                      <Link
                        key={skill.id}
                        href={`/material/${skill.id}`}
                        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-mint-soft"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-3">
                            <p className="truncate text-xs font-bold text-ink group-hover:text-pine-dark">
                              {skill.title}
                            </p>
                            <span className="text-[0.6rem] font-bold text-ink-faint">
                              {skill.mastery}%
                            </span>
                          </div>
                          <div className="progress-track mt-2 h-1">
                            <div className="progress-fill" style={{ width: `${skill.mastery}%` }} />
                          </div>
                        </div>
                        <MasteryPill
                          stage={stageForMastery(skill.mastery)}
                          className="hidden sm:inline-flex"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}

            {dashboard.paths.map((path) => (
              <div key={path.id}>
                <div className="flex items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-lg border border-line bg-canvas text-pine"><PathIcon name={path.icon} size={14} /></span>
                  <div className="flex-1">
                    <p className="text-xs font-bold text-ink">{path.shortTitle}</p>
                    <p className="text-[0.6rem] text-ink-faint">Ready-made topic</p>
                  </div>
                  <p className="font-mono text-[0.62rem] font-bold text-ink-faint">{path.mastery}% avg.</p>
                </div>
                <div className="mt-3 space-y-2.5">
                  {path.skills.map((skill) => (
                    <Link key={skill.id} href={`/session/${skill.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl px-3 py-2.5 transition-colors hover:bg-mint-soft">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate text-xs font-bold text-ink group-hover:text-pine-dark">{skill.title}</p>
                          <span className="text-[0.6rem] font-bold text-ink-faint">{skill.mastery}%</span>
                        </div>
                        <div className="progress-track mt-2 h-1">
                          <div className="progress-fill" style={{ width: `${skill.mastery}%` }} />
                        </div>
                      </div>
                      <MasteryPill stage={skill.stage} className="hidden sm:inline-flex" />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </article>

        <div className="space-y-5">
          <article className="surface rounded-[1.7rem] p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Mastery milestones</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold">Quiet achievements</h2>
              </div>
              <span className="font-mono text-[0.65rem] font-bold text-ink-faint">{earnedCount}/{dashboard.achievements.length}</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {dashboard.achievements.map((achievement) => {
                const Icon = achievementIcons[achievement.icon];
                return (
                  <div
                    key={achievement.id}
                    className={cn(
                      "rounded-2xl border p-4",
                      achievement.earned && achievement.tone === "green" && "border-pine/15 bg-mint",
                      achievement.earned && achievement.tone === "white" && "border-line bg-white",
                      achievement.earned && achievement.tone === "grey" && "border-line bg-slate/70",
                      !achievement.earned && "border-dashed border-line-strong bg-transparent opacity-75",
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <span className={cn("grid size-9 place-items-center rounded-xl", achievement.earned ? "bg-pine text-white" : "bg-canvas text-ink-faint")}>
                        <Icon size={15} />
                      </span>
                      {achievement.earned && <Check size={13} className="text-pine" />}
                    </div>
                    <p className="mt-4 text-xs font-bold text-ink">{achievement.name}</p>
                    <p className="mt-1 line-clamp-2 text-[0.62rem] leading-4 text-ink-faint">{achievement.description}</p>
                    {!achievement.earned && (
                      <div className="progress-track mt-3 h-1">
                        <div className="progress-fill !bg-sage" style={{ width: `${achievement.progress * 100}%` }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[0.62rem] leading-4 text-ink-faint">
              Badges only reflect meaningful learning milestones. They cannot be farmed by repeating easy questions.
            </p>
          </article>

          <article className="rounded-[1.7rem] bg-pine-deep p-6 text-white sm:p-7">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-[#9fd0b8]"><BarChart3 size={18} /></span>
              <div>
                <p className="text-xs font-bold">Honest by design</p>
                <p className="text-[0.65rem] text-white/50">No leaderboard. No loss. No pressure.</p>
              </div>
            </div>
            <p className="mt-6 font-display text-2xl leading-8 text-white/85">
              “Take your time. Understanding matters more than speed.”
            </p>
            <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/10 pt-5">
              {[
                ["0", "streak losses"],
                ["0", "XP points"],
                [`${dashboard.recentEvents.length}`, "real insights"],
              ].map(([value, label]) => (
                <div key={label}>
                  <p className="font-display text-xl">{value}</p>
                  <p className="mt-0.5 text-[0.58rem] font-semibold text-white/45">{label}</p>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[0.75fr_1.25fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <p className="eyebrow">How NOOK measures growth</p>
          <h2 className="mt-2 font-display text-2xl font-semibold">Mastery over activity</h2>
          <div className="mt-5 space-y-4">
            {[
              { icon: Brain, title: "Evidence", copy: "Difficulty, correctness, confidence, and time all inform the estimate." },
              { icon: Route, title: "Variety", copy: "Transfer across different challenges builds more confidence than repetition." },
              { icon: UsersRound, title: "No comparison", copy: "Your trajectory is measured against your own previous understanding." },
            ].map((item) => (
              <div key={item.title} className="flex gap-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint text-pine"><item.icon size={15} /></span>
                <div>
                  <p className="text-xs font-bold text-ink">{item.title}</p>
                  <p className="mt-1 text-[0.65rem] leading-5 text-ink-faint">{item.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Learning history</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">What changed recently</h2>
            </div>
            <BookOpen size={18} className="text-pine" />
          </div>
          <div className="mt-5 divide-y divide-line">
            {dashboard.recentEvents.map((event) => {
              const Icon = event.kind === "correction" ? RotateCcw : event.kind === "milestone" ? Sparkles : event.kind === "mastery" ? TrendingUp : BookOpen;
              return (
                <div key={event.id} className="flex gap-4 py-4 first:pt-1 last:pb-1">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint-soft text-pine"><Icon size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs font-bold text-ink">{event.title}</p>
                      <span className="text-[0.6rem] font-semibold text-ink-faint">{formatRelativeDate(event.timestamp)}</span>
                    </div>
                    <p className="mt-1 text-[0.68rem] leading-5 text-ink-faint">{event.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-line-strong p-4">
            <Lightbulb size={16} className="shrink-0 text-[#8a6b2f]" />
            <p className="text-[0.65rem] leading-5 text-ink-faint">
              Notice how your last correction led to a clearer understanding. That is more valuable than a perfect answer.
            </p>
          </div>
        </article>
      </section>
    </div>
  );
}
