"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Flame,
  Leaf,
  Lightbulb,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { MasteryPill } from "@/components/mastery-pill";
import { PathIcon } from "@/components/path-icon";
import { ProgressRing } from "@/components/progress-ring";
import { EmptyState } from "@/components/empty-state";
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
  const { dashboard, preferences } = useApp();
  const primaryPath = dashboard.paths[0];
  const currentSkill = primaryPath?.skills.find((skill) => skill.id === primaryPath.nextSkillId) ?? primaryPath?.skills[0];
  const totalMinutes = dashboard.weeklyActivity.reduce((sum, day) => sum + day.minutes, 0);
  const masteryDelta = dashboard.weeklyActivity.reduce((sum, day) => sum + day.masteryDelta, 0);
  const activeDays = dashboard.weeklyActivity.filter((day) => day.minutes > 0).length;
  const maxMinutes = Math.max(...dashboard.weeklyActivity.map((day) => day.minutes), 1);
  const dateLabel = useSyncExternalStore(subscribeToNothing, readDateLabel, () => "Today");
  const greeting = useSyncExternalStore(subscribeToNothing, readGreeting, () => "Welcome back");
  const firstName = preferences.displayName.split(" ")[0];

  if (!primaryPath || !currentSkill) {
    return (
      <div className="container-page py-10 sm:py-14">
        <h1 className="font-display text-4xl font-medium sm:text-5xl">
          {greeting}{firstName ? `, ${firstName}` : ""}.
        </h1>
        <EmptyState
          title="Your library is being prepared."
          copy="New topics and questions are being added. Once they are ready, your next session will appear right here."
        />
      </div>
    );
  }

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
          <p className="mt-2 text-sm text-ink-soft">Here’s a focused next step—nothing more.</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
          <span className="grid size-7 place-items-center rounded-full bg-mint text-pine"><Leaf size={13} /></span>
          Your pace: {preferences.pace}
        </div>
      </header>

      <section className="mt-9 grid gap-5 xl:grid-cols-[1.45fr_0.8fr]">
        <article className="surface-raised relative overflow-hidden rounded-[1.7rem] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-mint/55 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-10 h-32 w-48 dot-pattern opacity-35" />
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow">Continue your path</span>
              <MasteryPill stage={currentSkill.stage} />
            </div>
            <div className="mt-7 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
                  <span>{primaryPath.shortTitle}</span>
                  <ChevronRight size={12} />
                  <span>{currentSkill.shortTitle}</span>
                </div>
                <h2 className="mt-3 text-balance font-display text-4xl font-medium leading-tight sm:text-5xl">
                  {currentSkill.title}
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-6 text-ink-soft">{currentSkill.description}</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {[
                    { icon: Clock3, text: `${preferences.sessionLength} min` },
                    { icon: BrainCircuit, text: "Adaptive difficulty" },
                    { icon: CircleHelp, text: "Hints when useful" },
                  ].map((item) => (
                    <span key={item.text} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[0.68rem] font-bold text-ink-soft">
                      <item.icon size={12} className="text-pine" /> {item.text}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-5 md:flex-col md:items-end">
                <ProgressRing value={currentSkill.mastery} size={92} stroke={6} sublabel="mastery" />
                <Link href={`/session/${currentSkill.id}`} className="button-primary whitespace-nowrap">
                  Continue learning <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </article>

        <article className="surface rounded-[1.7rem] p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Your rhythm</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">This week</h2>
            </div>
            <button className="button-ghost !min-h-8 !px-2" aria-label="More weekly options"><MoreHorizontal size={17} /></button>
          </div>
          <div className="mt-7 flex h-32 items-end justify-between gap-2" aria-label="Learning activity for the week">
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
                <span className={cn("text-[0.62rem] font-bold", day.isToday ? "text-pine" : "text-ink-faint")}>{day.day}</span>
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
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1fr_0.64fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow">Learning paths</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Keep building</h2>
            </div>
            <Link href="/learn" className="button-ghost">View all <ArrowRight size={14} /></Link>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {dashboard.paths.slice(0, 4).map((path) => {
              const nextSkill = path.skills.find((skill) => skill.id === path.nextSkillId) ?? path.skills[0];
              const tint = {
                forest: "bg-pine text-white",
                sage: "bg-mint text-pine-dark",
                sand: "bg-sand text-ink",
                slate: "bg-slate text-ink",
              }[path.color];
              return (
                <Link
                  key={path.id}
                  href={path.id === primaryPath.id ? `/session/${nextSkill.id}` : "/learn"}
                  className="group rounded-2xl border border-line bg-paper p-4 transition-all hover:-translate-y-0.5 hover:border-sage hover:shadow-soft"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("grid size-10 place-items-center rounded-xl", tint)}>
                      <PathIcon name={path.icon} size={18} strokeWidth={1.8} />
                    </span>
                    <span className="font-mono text-[0.65rem] font-bold text-ink-faint">{path.progress}%</span>
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-ink group-hover:text-pine-dark">{path.shortTitle}</h3>
                  <p className="mt-1 truncate text-[0.68rem] text-ink-faint">Next: {nextSkill.shortTitle}</p>
                  <div className="progress-track mt-4">
                    <div className="progress-fill" style={{ width: `${path.progress}%` }} />
                  </div>
                </Link>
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
                  <p className="mt-1.5 text-[0.62rem] text-ink-faint">{goal.cadence === "flexible" ? "Whenever it feels useful" : `This ${goal.cadence}`}</p>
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
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Recent insights</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">What changed</h2>
            </div>
            <Link href="/progress" className="button-ghost">Full progress <ArrowRight size={14} /></Link>
          </div>
          <div className="mt-5 divide-y divide-line">
            {dashboard.recentEvents.length === 0 && (
              <p className="py-4 text-xs leading-5 text-ink-faint">
                Nothing yet. Finish a session and what changed will show up here.
              </p>
            )}
            {dashboard.recentEvents.slice(0, 3).map((event) => {
              const Icon = event.kind === "correction" ? RotateCcw : event.kind === "milestone" ? Sparkles : event.kind === "mastery" ? TrendingUp : BookOpen;
              return (
                <div key={event.id} className="flex gap-4 py-4 first:pt-1 last:pb-0">
                  <span className={cn(
                    "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
                    event.kind === "milestone" ? "bg-mint text-pine" : event.kind === "correction" ? "bg-warm-white text-ink-soft" : "bg-mint-soft text-pine",
                  )}>
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-bold text-ink">{event.title}</p>
                      <span className="shrink-0 text-[0.62rem] font-semibold text-ink-faint">{formatRelativeDate(event.timestamp)}</span>
                    </div>
                    <p className="mt-1 text-[0.7rem] leading-5 text-ink-faint">{event.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="relative overflow-hidden rounded-[1.7rem] bg-pine-deep p-6 text-white sm:p-7">
          <div className="absolute -bottom-16 -right-10 size-48 rounded-full border-[26px] border-white/[0.035]" />
          <div className="relative">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-[#9fd0b8]"><Lightbulb size={18} /></span>
            <p className="mt-6 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-white/45">Personal best</p>
            <p className="mt-2 font-display text-3xl">{dashboard.personalBest.value}</p>
            <p className="mt-1 text-sm font-semibold">{dashboard.personalBest.label}</p>
            <p className="mt-3 text-xs leading-5 text-white/55">{dashboard.personalBest.detail}</p>
            <div className="mt-7 flex items-center gap-2 border-t border-white/10 pt-4 text-[0.65rem] text-white/45">
              <Flame size={13} className="text-[#9fd0b8]" /> Celebrated, never required
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
