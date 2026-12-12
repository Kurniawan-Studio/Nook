"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileText,
  Leaf,
  Lock,
  Plus,
} from "lucide-react";
import { MaterialStudio } from "@/components/material/material-studio";
import { MasteryPill } from "@/components/mastery-pill";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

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
  const dateLabel = useSyncExternalStore(subscribeToNothing, readDateLabel, () => "Today");
  const greeting = useSyncExternalStore(subscribeToNothing, readGreeting, () => "Welcome back");
  const firstName = preferences.displayName.split(" ")[0];

  return (
    <div className="container-page py-7 sm:py-10 lg:py-12">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
            <CalendarDays size={14} />
            <span>{dateLabel}</span>
          </div>
          <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">
            {greeting}{firstName ? `, ${firstName}` : ""}.
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-faint">
          <span className="grid size-7 place-items-center rounded-full bg-mint text-pine">
            <Leaf size={13} />
          </span>
          {totalMinutes > 0 ? `${totalMinutes} minutes this week` : "Ready when you are"}
        </div>
      </header>

      {/* The one thing this app is for. */}
      <section className="surface-raised mt-6 rounded-[1.7rem] p-5 sm:p-8">
        <p className="eyebrow">Ask</p>
        <h2 className="mt-2 text-balance font-display text-3xl font-medium sm:text-4xl">
          What do you want to learn?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">
          Ask a question. If you like the answer, press one button and we write your own material:
          the explanation, the concepts, and the questions to test yourself.
        </p>
        <div className="mt-5">
          <MaterialStudio />
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-[0.65rem] text-ink-faint">
          <Lock size={12} className="text-pine" /> Everything you build stays private to your
          account.
        </p>
      </section>

      {/* Your library. */}
      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">Your material</h2>
          <Link href="/learn" className="button-secondary !min-h-10 !text-xs sm:!text-sm">
            <Plus size={15} /> Manage all
          </Link>
        </div>

        {materials.length === 0 ? (
          <div className="surface mt-4 rounded-[1.5rem] px-5 py-10 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint-soft text-pine">
              <FileText size={20} />
            </span>
            <p className="mt-4 font-display text-xl font-semibold">Nothing here yet</p>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-ink-faint">
              Ask your first question above. The answer becomes material you can practise.
            </p>
            <Link href="/learn" className="button-primary mx-auto mt-5 !min-h-[3.25rem]">
              <BookOpen size={16} /> Add material yourself
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {materials.map((material) => {
              const nextSkill =
                material.skills.find((skill) => skill.mastery < 90) ?? material.skills[0];
              const average = material.skills.length
                ? Math.round(
                    material.skills.reduce((sum, skill) => sum + skill.mastery, 0) /
                      material.skills.length,
                  )
                : 0;

              return (
                <article
                  key={material.id}
                  className="surface flex flex-col gap-4 rounded-[1.5rem] p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-pine">
                      <FileText size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 dir="auto" className="break-words text-sm font-bold text-ink">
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
                            ? material.note ?? "Could not be built yet."
                            : "Writing your material…"}
                      </p>
                    </div>
                  </div>

                  {material.status === "ready" && nextSkill ? (
                    <Link
                      href={`/material/${nextSkill.id}`}
                      className="button-primary !min-h-12 !text-sm sm:!min-w-44"
                    >
                      {nextSkill.mastery > 0 ? "Continue" : "Start"} <ArrowRight size={16} />
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {materials.length > 0 ? (
        <p className="mt-5 flex items-center gap-2 text-xs text-ink-faint">
          <span
            className={cn(
              "size-1.5 rounded-full",
              dashboard.recentEvents.length ? "bg-pine" : "bg-line-strong",
            )}
          />
          {dashboard.recentEvents.length
            ? "Your progress and milestones are on the Progress page."
            : "Finish one session and your progress appears here."}
        </p>
      ) : null}
    </div>
  );
}
