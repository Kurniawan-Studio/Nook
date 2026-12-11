"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Flame,
  Leaf,
  Lightbulb,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { MaterialNextStep, MaterialsPanel } from "@/components/material/materials-panel";
import { useApp } from "@/providers/app-provider";
import { cn, formatRelativeDate } from "@/lib/utils";

// The clock is read on the client only, so the server and the browser never
// disagree about the day. The server renders a neutral fallback.
const subscribeToNothing = () => () => {};

function readDateLabel() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function readGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient() {
  const { dashboard, materials, preferences } = useApp();
  const totalMinutes = dashboard.weeklyActivity.reduce((sum, day) => sum + day.minutes, 0);
  const masteryDelta = dashboard.weeklyActivity.reduce((sum, day) => sum + day.masteryDelta, 0);
  const activeDays = dashboard.weeklyActivity.filter((day) => day.minutes > 0).length;
  const maxMinutes = Math.max(...dashboard.weeklyActivity.map((day) => day.minutes), 1);
  const dateLabel = useSyncExternalStore(subscribeToNothing, readDateLabel, () => "Today");
  const greeting = useSyncExternalStore(subscribeToNothing, readGreeting, () => "Welcome back");
  const firstName = preferences.displayName.split(" ")[0];
  const hasMaterials = materials.some((material) => material.status === "ready");

  const readyTopics = dashboard.paths.flatMap((path) =>
    path.skills.map((skill) => ({ path, skill })),
  );

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
            <CalendarDays size={14} />
            <span>{dateLabel}</span>
          </div>
          <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">
            {greeting}{firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            {hasMaterials
              ? "Your own material, one focused step at a time."
              : "Start with the material you want to understand."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
          <span className="grid size-7 place-items-center rounded-full bg-mint text-pine">
            <Leaf size={13} />
          </span>
          Your pace: {preferences.pace}
        </div>
      </header>

      <section className="mt-8">
        <MaterialsPanel />
      </section>

      {hasMaterials ? <MaterialNextStep /> : null}

      <section className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_0.8fr]">
        <article className="surface-raised relative overflow-hidden rounded-[1.7rem] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-mint/55 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-10 h-32 w-48 dot-pattern opacity-35" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow">Ready-made topics</span>
              <Link href="/learn" className="button-ghost">
                Browse all <ArrowRight size={14} />
              </Link>
            </div>

            {readyTopics.length ? (
              <>
                <h2 className="mt-4 text-balance font-display text-3xl font-medium sm:text-4xl">
                  Or practise something we already prepared.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-ink-soft">
                  Your own material always comes first. These are shared topics you can try at any
                  time.
                </p>
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {readyTopics.slice(0, 6).map(({ path, skill }) => (
                    <Link
                      key={skill.id}
                      href={`/session/${skill.id}`}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3 transition-colors hover:border-sage hover:bg-mint-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-bold text-ink group-hover:text-pine-dark">
                          {skill.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[0.62rem] text-ink-faint">
                          {path.shortTitle}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-[0.62rem] font-bold text-ink-faint">
                          {skill.mastery}%
                        </span>
                        <ChevronRight size={14} className="text-ink-faint" />
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-4 font-display text-3xl font-medium">
                  Your first session starts with your material.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-ink-soft">
                  Add what you want to understand above. We will turn it into concepts and questions
                  you can practise.
                </p>
                <Link href="/learn" className="button-secondary mt-6">
                  <BookOpen size={15} /> Open my material
                </Link>
              </>
            )}
          </div>
        </article>

        <WeeklyRhythm
          totalMinutes={totalMinutes}
          activeDays={activeDays}
          masteryDelta={masteryDelta}
          maxMinutes={maxMinutes}
        />
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.64fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Recent insights</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">What changed</h2>
            </div>
            <Link href="/progress" className="button-ghost">
              Full progress <ArrowRight size={14} />
            </Link>
          </div>
          <div className="mt-5 divide-y divide-line">
            {dashboard.recentEvents.length === 0 && (
              <p className="py-4 text-xs leading-5 text-ink-faint">
                Nothing yet. Finish a session and what changed will show up here.
              </p>
            )}
            {dashboard.recentEvents.slice(0, 3).map((event) => {
              const Icon =
                event.kind === "correction"
                  ? RotateCcw
                  : event.kind === "milestone"
                    ? Sparkles
                    : event.kind === "mastery"
                      ? TrendingUp
                      : BookOpen;
              return (
                <div key={event.id} className="flex gap-4 py-4 first:pt-1 last:pb-0">
                  <span
                    className={cn(
                      "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
                      event.kind === "milestone"
                        ? "bg-mint text-pine"
                        : event.kind === "correction"
                          ? "bg-warm-white text-ink-soft"
                          : "bg-mint-soft text-pine",
                    )}
                  >
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-bold text-ink">{event.title}</p>
                      <span className="shrink-0 text-[0.62rem] font-semibold text-ink-faint">
                        {formatRelativeDate(event.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-[0.7rem] leading-5 text-ink-faint">{event.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Optional goals</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Your intention</h2>
            </div>
            <Target size={19} className="text-pine" />
          </div>
          <div className="mt-6 space-y-5">
            {dashboard.goals.length === 0 && (
              <p className="text-xs leading-5 text-ink-faint">
                No goals yet. Goals are optional — you can add one whenever it helps.
              </p>
            )}
            {dashboard.goals.map((goal) => {
              const percent = Math.min(100, Math.round((goal.current / goal.target) * 100));
              return (
                <div key={goal.id}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="text-xs font-bold text-ink">{goal.title}</p>
                    <p className="text-[0.65rem] font-semibold text-ink-faint">
                      {goal.current} / {goal.target} {goal.unit}
                    </p>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill !bg-sage" style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-1.5 text-[0.62rem] text-ink-faint">
                    {goal.cadence === "flexible"
                      ? "Whenever it feels useful"
                      : `This ${goal.cadence}`}
                  </p>
                </div>
              );
            })}
          </div>
          <Link href="/plan" className="button-secondary mt-6 w-full !min-h-10 !text-xs">
            Adjust my plan
          </Link>
        </article>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.64fr]">
        <article className="rounded-[1.7rem] bg-pine-deep p-6 text-white sm:p-7">
          <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-[#9fd0b8]">
            <Lightbulb size={18} />
          </span>
          <p className="mt-6 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white/45">
            Personal best
          </p>
          <p className="mt-2 font-display text-3xl">{dashboard.personalBest.value}</p>
          <p className="mt-1 text-sm font-semibold">{dashboard.personalBest.label}</p>
          <p className="mt-3 text-xs leading-5 text-white/55">{dashboard.personalBest.detail}</p>
          <div className="mt-7 flex items-center gap-2 border-t border-white/10 pt-4 text-[0.65rem] text-white/45">
            <Flame size={13} className="text-[#9fd0b8]" /> Celebrated, never required
          </div>
        </article>
      </section>
    </div>
  );
}

function WeeklyRhythm({
  totalMinutes,
  activeDays,
  masteryDelta,
  maxMinutes,
}: {
  totalMinutes: number;
  activeDays: number;
  masteryDelta: number;
  maxMinutes: number;
}) {
  const { dashboard } = useApp();

  return (
    <article className="surface rounded-[1.7rem] p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">Your rhythm</p>
          <h2 className="mt-1.5 font-display text-2xl font-semibold">This week</h2>
        </div>
        <button className="button-ghost !min-h-8 !px-2" aria-label="More weekly options">
          <MoreHorizontal size={17} />
        </button>
      </div>
      <div
        className="mt-7 flex h-32 items-end justify-between gap-2"
        aria-label="Learning activity for the week"
      >
        {dashboard.weeklyActivity.map((day) => (
          <div key={day.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <div className="group relative flex h-full w-full items-end justify-center">
              {day.minutes > 0 && (
                <span className="absolute -top-1 hidden -translate-y-full rounded-md bg-pine-deep px-2 py-1 text-[0.6rem] font-bold text-white group-hover:block">
                  {day.minutes}m
                </span>
              )}
              <span
                className={cn(
                  "w-full max-w-7 rounded-t-[0.45rem] transition-all",
                  day.isToday ? "bg-pine/35" : "bg-mint",
                )}
                style={{ height: `${Math.max(8, (day.minutes / maxMinutes) * 100)}%` }}
              />
            </div>
            <span
              className={cn(
                "text-[0.62rem] font-bold",
                day.isToday ? "text-pine" : "text-ink-faint",
              )}
            >
              {day.day}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-3 divide-x divide-line border-t border-line pt-4 text-center">
        <div>
          <p className="font-display text-xl font-semibold">{totalMinutes}m</p>
          <p className="mt-0.5 text-[0.62rem] font-semibold text-ink-faint">focused</p>
        </div>
        <div>
          <p className="font-display text-xl font-semibold">{activeDays}</p>
          <p className="mt-0.5 text-[0.62rem] font-semibold text-ink-faint">learning days</p>
        </div>
        <div>
          <p className="font-display text-xl font-semibold text-pine">+{masteryDelta}</p>
          <p className="mt-0.5 text-[0.62rem] font-semibold text-ink-faint">mastery pts</p>
        </div>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-[0.65rem] text-ink-faint">
        <Check size={12} className="text-pine" /> Rest days never remove progress
      </p>
    </article>
  );
}
