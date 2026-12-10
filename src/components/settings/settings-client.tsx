"use client";

import { useState } from "react";
import {
  BellRing,
  Check,
  ChevronRight,
  Cloud,
  Database,
  Download,
  Eye,
  Gauge,
  KeyRound,
  LockKeyhole,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Timer,
  UserRound,
  Waves,
} from "lucide-react";
import { savePreferencesAction } from "@/lib/actions";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { useApp } from "@/providers/app-provider";
import { cn, initials } from "@/lib/utils";

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors",
        checked ? "border-pine bg-pine" : "border-line-strong bg-line",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[1.35rem]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

export function SettingsClient() {
  const { preferences, setPreferences, resetDemo } = useApp();
  const [saved, setSaved] = useState(false);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  async function update(patch: Partial<typeof preferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    setSaved(false);
    await savePreferencesAction(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  }

  function exportData() {
    const raw = window.localStorage.getItem("nook.learning-state.v1");
    const payload = {
      exportedAt: new Date().toISOString(),
      product: "NOOK",
      learningState: raw ? JSON.parse(raw) : null,
      preferences,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nook-learning-export-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="container-page py-8 sm:py-10 lg:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">Settings</p>
        <h1 className="mt-2 text-balance font-display text-4xl font-medium sm:text-5xl">Make NOOK feel like yours.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          Your learning environment should be encouraging—not controlling. Adjust anything here whenever your life changes.
        </p>
      </header>

      <div className="mt-9 grid gap-5 xl:grid-cols-[0.78fr_1.22fr]">
        <div className="space-y-5">
          <article className="surface rounded-[1.7rem] p-6">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-pine text-lg font-bold text-white">
                {initials(preferences.displayName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-semibold">{preferences.displayName}</p>
                <p className="mt-0.5 text-xs text-ink-faint">Learning with intention</p>
              </div>
            </div>
            <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-canvas/45 p-4">
              <div className="flex items-center gap-2.5">
                <Cloud size={15} className="text-pine" />
                <p className="text-xs font-bold text-ink">{supabaseConfigured ? "Supabase connected" : "Guided demo mode"}</p>
              </div>
              <p className="mt-2 text-[0.65rem] leading-5 text-ink-faint">
                {supabaseConfigured
                  ? "Sessions and preferences sync securely to your Supabase account."
                  : "Progress is stored on this device. Connect Supabase in .env.local to sync across devices."}
              </p>
            </div>
            <p className="mt-4 flex items-center gap-2 text-[0.65rem] text-ink-faint">
              <UserRound size={13} className="text-pine" /> Update your name and intention below.
            </p>
          </article>

          <article className="surface rounded-[1.7rem] p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><Gauge size={18} /></span>
              <div>
                <p className="text-xs font-bold text-ink">Session defaults</p>
                <p className="text-[0.62rem] text-ink-faint">Used for every new session</p>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="flex justify-between text-xs font-bold text-ink">
                  Session length <span className="text-pine">{preferences.sessionLength} minutes</span>
                </span>
                <input
                  type="range"
                  min={10}
                  max={45}
                  step={5}
                  value={preferences.sessionLength}
                  onChange={(event) => void update({ sessionLength: Number(event.target.value) as typeof preferences.sessionLength })}
                  className="mt-2 w-full accent-pine"
                />
              </label>
              <label className="block">
                <span className="flex justify-between text-xs font-bold text-ink">
                  Break reminder <span className="text-pine">every {preferences.breakEvery} min</span>
                </span>
                <input
                  type="range"
                  min={10}
                  max={30}
                  step={5}
                  value={preferences.breakEvery}
                  onChange={(event) => void update({ breakEvery: Number(event.target.value) as typeof preferences.breakEvery })}
                  className="mt-2 w-full accent-pine"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-ink">Learning pace</span>
                <select
                  value={preferences.pace}
                  onChange={(event) => void update({ pace: event.target.value as typeof preferences.pace })}
                  className="input-control mt-2"
                >
                  <option value="slow">Slow and reflective</option>
                  <option value="steady">Steady</option>
                  <option value="intensive">Intensive</option>
                </select>
              </label>
            </div>
          </article>

          <article className="surface rounded-[1.7rem] p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><ShieldCheck size={18} /></span>
              <div>
                <p className="text-xs font-bold text-ink">Privacy</p>
                <p className="text-[0.62rem] text-ink-faint">You control your data</p>
              </div>
            </div>
            <div className="mt-5 space-y-3 text-xs">
              <div className="flex items-center gap-3 rounded-xl bg-canvas/60 p-3.5">
                <LockKeyhole size={14} className="text-pine" />
                <div>
                  <p className="font-bold text-ink">RLS-protected</p>
                  <p className="mt-0.5 text-[0.62rem] text-ink-faint">You can only access your own learning data.</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-canvas/60 p-3.5">
                <Eye size={14} className="text-pine" />
                <div>
                  <p className="font-bold text-ink">No behavior tracking</p>
                  <p className="mt-0.5 text-[0.62rem] text-ink-faint">No ad pixels, no third-party analytics.</p>
                </div>
              </div>
            </div>
            <ChangePasswordForm />
          </article>
        </div>

        <div className="space-y-5">
          <article className="surface rounded-[1.7rem] p-6 sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Profile & display</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold">Personal details</h2>
              </div>
              <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><Palette size={17} /></span>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-ink">Display name</span>
                <input
                  value={preferences.displayName}
                  onChange={(event) => setPreferences({ ...preferences, displayName: event.target.value })}
                  onBlur={(event) => void update({ displayName: event.target.value })}
                  className="input-control mt-2"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-ink">Learning intention</span>
                <input
                  value={preferences.learningGoal}
                  onChange={(event) => setPreferences({ ...preferences, learningGoal: event.target.value })}
                  onBlur={(event) => void update({ learningGoal: event.target.value })}
                  className="input-control mt-2"
                />
              </label>
            </div>
          </article>

          <article className="surface rounded-[1.7rem] p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Experience</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold">Comfort & feedback</h2>
              </div>
              <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><Sparkles size={17} /></span>
            </div>
            <div className="mt-5 divide-y divide-line">
              {[
                {
                  icon: Waves,
                  title: "Gentle animations",
                  copy: "Smooth transitions, completion cues, and progress motion.",
                  checked: !preferences.reducedMotion,
                  change: (value: boolean) => update({ reducedMotion: !value }),
                },
                {
                  icon: KeyRound,
                  title: "Subtle sound effects",
                  copy: "Off by default. Never uses urgency or alarm sounds.",
                  checked: preferences.soundEffects,
                  change: (value: boolean) => update({ soundEffects: value }),
                },
                {
                  icon: BellRing,
                  title: "Optional reminders",
                  copy: "A single kind nudge. Never a missed-day warning.",
                  checked: preferences.reminders,
                  change: (value: boolean) => update({ reminders: value }),
                },
              ].map((item) => (
                <div key={item.title} className="flex items-center gap-4 py-4 first:pt-1 last:pb-1">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-canvas text-pine"><item.icon size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-ink">{item.title}</p>
                    <p className="mt-1 text-[0.65rem] leading-5 text-ink-faint">{item.copy}</p>
                  </div>
                  <Toggle checked={item.checked} onChange={item.change} label={item.title} />
                </div>
              ))}
            </div>
            {preferences.reminders && (
              <label className="mt-5 block">
                <span className="text-xs font-bold text-ink">Preferred reminder time</span>
                <input
                  type="time"
                  value={preferences.reminderTime}
                  onChange={(event) => void update({ reminderTime: event.target.value })}
                  className="input-control mt-2 sm:w-52"
                />
              </label>
            )}
            <div className="mt-6 flex items-center gap-3 rounded-xl border border-pine/10 bg-mint-soft p-3.5">
              {saved ? <Check size={15} className="text-pine" /> : <Save size={15} className="text-pine" />}
              <p className="text-[0.65rem] font-semibold text-pine-dark">
                {saved ? "Your preferences are saved." : "Preferences update automatically."}
              </p>
            </div>
          </article>

          <article className="surface rounded-[1.7rem] p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Data & account</p>
                <h2 className="mt-1.5 font-display text-2xl font-semibold">Your learning record</h2>
              </div>
              <span className="grid size-10 place-items-center rounded-xl bg-mint text-pine"><Database size={17} /></span>
            </div>
            <div className="mt-5 space-y-2.5">
              <button type="button" onClick={exportData} className="flex w-full items-center gap-3 rounded-xl border border-line bg-canvas/45 p-4 text-left transition-colors hover:bg-mint-soft">
                <Download size={15} className="text-pine" />
                <div className="flex-1">
                  <p className="text-xs font-bold text-ink">Export my learning data</p>
                  <p className="mt-0.5 text-[0.62rem] text-ink-faint">Download a readable JSON backup.</p>
                </div>
                <ChevronRight size={15} className="text-ink-faint" />
              </button>
              <button type="button" onClick={resetDemo} className="flex w-full items-center gap-3 rounded-xl border border-line bg-canvas/45 p-4 text-left transition-colors hover:bg-danger-soft">
                <RotateCcw size={15} className="text-danger" />
                <div className="flex-1">
                  <p className="text-xs font-bold text-ink">Reset guided demo</p>
                  <p className="mt-0.5 text-[0.62rem] text-ink-faint">Restore sample paths and progress.</p>
                </div>
                <ChevronRight size={15} className="text-ink-faint" />
              </button>
            </div>
            <div className="mt-5 rounded-2xl border border-warning/20 bg-warning-soft p-4">
              <div className="flex gap-3">
                <Timer size={15} className="mt-0.5 shrink-0 text-warning" />
                <div>
                  <p className="text-xs font-bold text-ink">No account deletion is required in demo mode</p>
                  <p className="mt-1 text-[0.62rem] leading-5 text-ink-faint">
                    When connected, account deletion removes profiles, sessions, attempts, goals, and preferences from Supabase.
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
