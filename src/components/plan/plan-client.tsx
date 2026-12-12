"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CircleCheck,
  Coffee,
  Compass,
  Info,
  Minus,
  Pause,
  Plus,
  Target,
  Timer,
  Waves,
} from "lucide-react";
import { saveGoalAction, savePreferencesAction } from "@/lib/actions";
import type { LearningGoal } from "@/lib/types";
import { useApp } from "@/providers/app-provider";
import { cn } from "@/lib/utils";

const sessionLengths = [10, 15, 20, 30, 45] as const;
const difficulties = [
  { value: "gentle", label: "Gentle", copy: "Build confidence first" },
  { value: "adaptive", label: "Adaptive", copy: "Respond to your evidence" },
  { value: "challenging", label: "Challenging", copy: "A little more stretch" },
] as const;

export function PlanClient() {
  const { dashboard, materials, preferences, setPreferences, setGoal } = useApp();
  const nextMaterial = materials.find((material) => material.status === "ready");
  const nextSkill =
    nextMaterial?.skills.find((skill) => skill.mastery < 90) ?? nextMaterial?.skills[0];
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function updatePreferences(patch: Partial<typeof preferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setMessage(null);
    setSaving(true);
    try {
      await savePreferencesAction(next);
      setMessage("Your plan is saved.");
    } catch {
      setMessage("Saved on this device.");
    } finally {
      setSaving(false);
    }
  }

  function adjustGoal(goal: LearningGoal, direction: -1 | 1) {
    const step = goal.unit === "minutes" ? 10 : 1;
    const updated: LearningGoal = {
      ...goal,
      target: Math.max(1, goal.target + direction * step),
      completed: goal.current >= goal.target + direction * step,
    };
    setGoal(updated);
    void saveGoalAction(updated);
  }

  function addGoal() {
    const newGoal: LearningGoal = {
      id: `goal-${crypto.randomUUID()}`,
      title: "Learn something genuinely useful",
      target: 2,
      current: 0,
      unit: "skills",
      cadence: "flexible",
      completed: false,
    };
    setGoal(newGoal);
    void saveGoalAction(newGoal);
  }

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Your learning plan</p>
        <h1 className="mt-2 text-balance font-display text-4xl font-medium sm:text-5xl">
          A plan that belongs to you.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Set the pace that feels sustainable. You can change any of this whenever you need—NOOK adapts, never penalizes.
        </p>
      </header>

      <section className="mt-9 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="surface-raised rounded-[1.7rem] p-6 sm:p-8">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="eyebrow">Primary intention</p>
              <h2 className="mt-2 font-display text-3xl font-semibold">What matters to you right now?</h2>
            </div>
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint text-pine"><Target size={19} /></span>
          </div>

          <label className="mt-7 block">
            <span className="sr-only">Learning intention</span>
            <textarea
              defaultValue={preferences.learningGoal}
              onBlur={(event) => updatePreferences({ learningGoal: event.target.value })}
              className="input-control min-h-28 resize-none !text-base"
              placeholder="e.g. Understand statistics without rushing"
            />
          </label>

          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            <fieldset>
              <legend className="text-xs font-bold text-ink">Session length</legend>
              <p className="mt-1 text-[0.65rem] text-ink-faint">Choose what fits today. It can change tomorrow.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sessionLengths.map((length) => (
                  <button
                    key={length}
                    type="button"
                    onClick={() => updatePreferences({ sessionLength: length as (typeof sessionLengths)[number] })}
                    className={cn(
                      "rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all",
                      preferences.sessionLength === length
                        ? "border-pine bg-pine text-white shadow-sm"
                        : "border-line bg-paper text-ink-soft hover:border-sage",
                    )}
                  >
                    {length} min
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-bold text-ink">Break rhythm</legend>
              <p className="mt-1 text-[0.65rem] text-ink-faint">A short pause after focused work.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[10, 15, 20, 30].map((length) => (
                  <button
                    key={length}
                    type="button"
                    onClick={() => updatePreferences({ breakEvery: length as 10 | 15 | 20 | 30 })}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all",
                      preferences.breakEvery === length
                        ? "border-pine bg-mint text-pine-dark"
                        : "border-line bg-paper text-ink-soft hover:border-sage",
                    )}
                  >
                    <Coffee size={12} /> {length}m
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="mt-7 border-t border-line pt-6">
            <p className="text-xs font-bold text-ink">Challenge mode</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {difficulties.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => updatePreferences({ difficultyMode: mode.value })}
                  className={cn(
                    "rounded-2xl border p-4 text-left transition-all",
                    preferences.difficultyMode === mode.value
                      ? "border-pine bg-mint shadow-[0_0_0_1px_rgba(23,107,80,0.08)]"
                      : "border-line bg-paper hover:border-sage",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink">{mode.label}</span>
                    {preferences.difficultyMode === mode.value && <Check size={14} className="text-pine" />}
                  </div>
                  <p className="mt-1.5 text-[0.62rem] leading-4 text-ink-faint">{mode.copy}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <button type="button" onClick={() => updatePreferences({ pace: preferences.pace === "slow" ? "steady" : preferences.pace === "steady" ? "intensive" : "slow" })} className="button-secondary">
              Pace: {preferences.pace}
            </button>
            <button type="button" onClick={() => updatePreferences({ reducedMotion: !preferences.reducedMotion })} className="button-secondary">
              {preferences.reducedMotion ? "Animations reduced" : "Animations full"}
            </button>
            <span className="ml-auto text-[0.62rem] text-ink-faint">{saving ? "Saving…" : message ?? "Changes save automatically"}</span>
          </div>
        </article>

        <div className="space-y-5">
          <article className="surface rounded-[1.7rem] p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Optional goals</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold">Gentle targets</h2>
              </div>
              <button type="button" onClick={addGoal} className="grid size-9 place-items-center rounded-xl border border-line bg-paper text-ink-soft hover:bg-mint-soft hover:text-pine" aria-label="Add a learning goal">
                <Plus size={16} />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {dashboard.goals.map((goal) => {
                const percent = Math.min(100, Math.round((goal.current / goal.target) * 100));
                return (
                  <div key={goal.id} className="rounded-2xl border border-line bg-canvas/55 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-ink">{goal.title}</p>
                        <p className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                          {goal.cadence === "flexible" ? "Flexible" : goal.cadence} · {goal.current} / {goal.target} {goal.unit}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => adjustGoal(goal, -1)} className="grid size-7 place-items-center rounded-lg border border-line bg-paper text-ink-faint hover:text-pine" aria-label={`Decrease ${goal.title}`}>
                          <Minus size={12} />
                        </button>
                        <button type="button" onClick={() => adjustGoal(goal, 1)} className="grid size-7 place-items-center rounded-lg border border-line bg-paper text-ink-faint hover:text-pine" aria-label={`Increase ${goal.title}`}>
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="progress-track mt-3">
                      <div className="progress-fill !bg-sage" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[0.62rem] leading-4 text-ink-faint">Goals are optional scaffolding—not obligations. Adjust or ignore them freely.</p>
          </article>

          <article className="rounded-[1.7rem] bg-pine-deep p-6 text-white">
            <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-[#9fd0b8]"><Compass size={18} /></span>
            <h2 className="mt-5 font-display text-2xl">A plan without punishment</h2>
            <p className="mt-2 text-xs leading-5 text-white/55">
              Missing a day changes nothing. Your mastery, achievements, and history remain intact.
            </p>
            <div className="mt-6 space-y-2.5">
              {["No lost streaks", "No guilt notifications", "No aggressive reminders"].map((item) => (
                <div key={item} className="flex items-center gap-2.5 text-xs text-white/70">
                  <span className="grid size-5 place-items-center rounded-full bg-white/10 text-[#9fd0b8]"><Check size={11} /></span>
                  {item}
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Weekly rhythm</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Choose when learning fits</h2>
            </div>
            <CalendarCheck2 size={18} className="text-pine" />
          </div>

          <div className="mt-6 grid grid-cols-7 gap-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => {
              const selected = preferences.weeklyDays.includes(index);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    const next = selected
                      ? preferences.weeklyDays.filter((item) => item !== index)
                      : [...preferences.weeklyDays, index];
                    if (!next.length) return;
                    void updatePreferences({ weeklyDays: next.sort((a, b) => a - b) });
                  }}
                  className={cn(
                    "rounded-2xl border p-2.5 text-center transition-all",
                    selected ? "border-pine/15 bg-mint" : "border-line bg-paper hover:border-sage",
                  )}
                  aria-pressed={selected}
                >
                  <p className="text-[0.62rem] font-bold text-ink-faint">{day}</p>
                  <span className={cn("mx-auto mt-3 grid size-7 place-items-center rounded-full", selected ? "bg-pine text-white" : "bg-canvas text-ink-faint")}>
                    {selected ? <Check size={12} /> : <Pause size={11} />}
                  </span>
                  <p className="mt-2 text-[0.58rem] font-bold text-ink-soft">{selected ? `${preferences.sessionLength}m` : "Open"}</p>
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-canvas/40 p-4">
            <Info size={15} className="shrink-0 text-ink-faint" />
            <p className="text-[0.65rem] leading-5 text-ink-faint">Open days are not failures. They simply mean learning remains flexible around your life.</p>
          </div>
        </article>

        <article className="surface rounded-[1.7rem] p-6 sm:p-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Next session</p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold">Ready when you are</h2>
            </div>
            <Timer size={18} className="text-pine" />
          </div>
          <div className="mt-6 rounded-2xl border border-line bg-[linear-gradient(135deg,#edf5ef,#ffffff)] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-pine">
                  {nextSkill && nextMaterial
                    ? `${nextMaterial.title} · ${nextSkill.title}`
                    : "Your next concept"}
                </p>
                <p className="mt-2 font-display text-2xl font-semibold">{preferences.sessionLength} focused minutes</p>
                <p className="mt-1.5 text-xs leading-5 text-ink-soft">{preferences.difficultyMode === "adaptive" ? "Challenge level adapts to your evidence" : preferences.difficultyMode}</p>
              </div>
              <span className="grid size-11 place-items-center rounded-2xl bg-pine text-white"><Waves size={19} /></span>
            </div>
            {nextSkill ? (
              <Link href={`/material/${nextSkill.id}`} className="button-primary mt-6 w-full">
                Start this session <ArrowRight size={16} />
              </Link>
            ) : (
              <p className="mt-6 rounded-xl bg-canvas/70 px-4 py-3 text-xs text-ink-faint">
                Add the material you want to practise and your next session appears here.
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center gap-2.5 text-[0.62rem] text-ink-faint">
            <CircleCheck size={13} className="text-pine" /> One primary action. Nothing else competing for attention.
          </div>
        </article>
      </section>
    </div>
  );
}
