"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, Check, Eye, EyeOff, Info, Loader2, Sparkles, UserRound } from "lucide-react";
import { signInAction, signUpAction, type AuthActionState } from "@/lib/actions";
import { PIN_LENGTH, USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from "@/lib/identity";
import { cn } from "@/lib/utils";

export function AuthForm({ initialMode = "signin" }: { initialMode?: "signin" | "signup" }) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [showPin, setShowPin] = useState(false);
  const initialState: AuthActionState = {};
  const [signInState, signIn, signInPending] = useActionState(signInAction, initialState);
  const [signUpState, signUp, signUpPending] = useActionState(signUpAction, initialState);
  const state = mode === "signin" ? signInState : signUpState;
  const pending = mode === "signin" ? signInPending : signUpPending;

  return (
    <div className="surface-raised w-full max-w-md rounded-[1.7rem] p-6 sm:p-8">
      <div className="flex rounded-xl border border-line bg-canvas/70 p-1">
        {[
          { id: "signin", label: "Sign in" },
          { id: "signup", label: "Create account" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id as typeof mode)}
            className={cn(
              "flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors",
              mode === item.id ? "bg-white text-ink shadow-sm" : "text-ink-faint hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-7">
        <p className="eyebrow">{mode === "signin" ? "Welcome back" : "Start learning calmly"}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">
          {mode === "signin" ? "Continue your progress." : "Create your learning space."}
        </h1>
        <p className="mt-2 text-xs leading-5 text-ink-faint">
          No email, no inbox. Just a name and a {PIN_LENGTH}-digit PIN you choose yourself.
        </p>
      </div>

      <form action={mode === "signin" ? signIn : signUp} className="mt-7 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink">Your name</span>
          <span className="relative block">
            <input
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={USERNAME_MAX_LENGTH}
              pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*"
              className="input-control !pl-10"
              placeholder="e.g. budi"
              required
            />
            <UserRound size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          </span>
          <span className="mt-1.5 block text-[0.62rem] text-ink-faint">
            {USERNAME_MIN_LENGTH}–{USERNAME_MAX_LENGTH} characters: letters, numbers, dots or dashes.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink">Your PIN</span>
          <span className="relative block">
            <input
              name="pin"
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              pattern="[0-9]*"
              maxLength={PIN_LENGTH}
              className="input-control !pr-11 tracking-[0.35em]"
              placeholder="••••••"
              required
            />
            <button
              type="button"
              onClick={() => setShowPin((value) => !value)}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-faint hover:text-pine"
              aria-label={showPin ? "Hide PIN" : "Show PIN"}
            >
              {showPin ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </span>
          <span className="mt-1.5 block text-[0.62rem] text-ink-faint">
            Exactly {PIN_LENGTH} digits. You can change it later in Settings.
          </span>
        </label>

        {state.error && (
          <div className="flex gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-[0.65rem] leading-5 text-danger">
            <Info size={14} className="mt-0.5 shrink-0" /> {state.error}
          </div>
        )}
        {state.message && (
          <div className="flex gap-2 rounded-xl bg-success-soft px-3.5 py-3 text-[0.65rem] leading-5 text-success">
            <Check size={14} className="mt-0.5 shrink-0" /> {state.message}
          </div>
        )}

        <button type="submit" disabled={pending} className="button-primary w-full !min-h-[3.25rem]">
          {pending ? <><Loader2 size={16} className="animate-spin" /> Working…</> : mode === "signin" ? <>Sign in <ArrowRight size={16} /></> : <>Create my space <ArrowRight size={16} /></>}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-ink-faint">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Link href="/api/demo" className="button-secondary w-full !min-h-[3.1rem]">
        <Sparkles size={15} /> Explore the guided demo
      </Link>

      <p className="mt-4 text-center text-[0.62rem] leading-5 text-ink-faint">
        Demo mode stays in this browser only. Create an account to keep your progress in sync.
      </p>
    </div>
  );
}
