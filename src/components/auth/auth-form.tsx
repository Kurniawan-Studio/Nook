"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, Check, Eye, EyeOff, Info, KeyRound, Loader2, Sparkles } from "lucide-react";
import { signInAction, signUpAction, type AuthActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [showPassword, setShowPassword] = useState(false);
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
          Your progress is protected and only visible to you.
        </p>
      </div>

      <form action={mode === "signin" ? signIn : signUp} className="mt-7 space-y-4">
        {mode === "signup" && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-ink">Name</span>
            <input name="name" type="text" autoComplete="name" className="input-control" placeholder="Your name" required />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-ink">Email</span>
          <input name="email" type="email" autoComplete="email" className="input-control" placeholder="you@example.com" required />
        </label>
        <label className="block">
          <span className="mb-1.5 flex justify-between text-xs font-bold text-ink">
            Password
            <Link href="/forgot-password" className="font-semibold text-pine hover:underline">Forgot it?</Link>
          </span>
          <span className="relative block">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className="input-control !pr-11"
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-faint hover:text-pine"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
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

      <div className="mt-6 rounded-xl border border-dashed border-line-strong bg-canvas/45 p-3.5">
        <div className="flex gap-2.5">
          <KeyRound size={14} className="mt-0.5 shrink-0 text-pine" />
          <p className="text-[0.62rem] leading-5 text-ink-faint">
            Demo mode uses this browser only. Add <span className="font-mono font-bold text-ink-soft">NEXT_PUBLIC_SUPABASE_URL</span> and <span className="font-mono font-bold text-ink-soft">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> to enable secure accounts and sync.
          </p>
        </div>
      </div>
    </div>
  );
}
