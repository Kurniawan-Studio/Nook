"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, ArrowRight, Check, Info, KeyRound, Loader2 } from "lucide-react";
import { resetPasswordAction } from "@/lib/actions";
import { BrandMark } from "@/components/brand-mark";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(resetPasswordAction, {});

  return (
    <main className="grid min-h-screen place-content-center bg-canvas px-5 py-10">
      <div className="mx-auto w-full max-w-md">
        <BrandMark />
        <div className="surface-raised mt-8 rounded-[1.7rem] p-6 sm:p-8">
          <span className="grid size-11 place-items-center rounded-2xl bg-mint text-pine"><KeyRound size={19} /></span>
          <p className="eyebrow mt-6">Recover access</p>
          <h1 className="mt-2 font-display text-3xl font-semibold">Reset your password.</h1>
          <p className="mt-2 text-xs leading-5 text-ink-faint">
            We’ll send one secure link. Nothing about your learning progress changes.
          </p>

          <form action={action} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink">Email</span>
              <input name="email" type="email" autoComplete="email" className="input-control" placeholder="you@example.com" required />
            </label>

            {state.error && (
              <p className="flex gap-2 rounded-xl bg-danger-soft px-3.5 py-3 text-[0.65rem] text-danger">
                <Info size={14} className="mt-0.5 shrink-0" /> {state.error}
              </p>
            )}
            {state.message && (
              <p className="flex gap-2 rounded-xl bg-success-soft px-3.5 py-3 text-[0.65rem] text-success">
                <Check size={14} className="mt-0.5 shrink-0" /> {state.message}
              </p>
            )}

            <button type="submit" disabled={pending} className="button-primary w-full">
              {pending ? <><Loader2 size={16} className="animate-spin" /> Sending…</> : <>Send reset link <ArrowRight size={16} /></>}
            </button>
          </form>
        </div>

        <Link href="/login" className="button-ghost mt-5"><ArrowLeft size={14} /> Back to sign in</Link>
      </div>
    </main>
  );
}
