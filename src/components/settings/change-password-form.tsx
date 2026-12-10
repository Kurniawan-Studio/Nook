"use client";

import { useActionState } from "react";
import { ArrowRight, Check, Info, KeyRound, Loader2 } from "lucide-react";
import { updatePasswordAction } from "@/lib/actions";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(updatePasswordAction, {});

  return (
    <div className="mt-5 border-t border-line pt-5">
      <div className="flex items-center gap-2.5">
        <KeyRound size={15} className="text-pine" />
        <div>
          <p className="text-xs font-bold text-ink">Change password</p>
          <p className="text-[0.62rem] text-ink-faint">Available after Supabase is connected.</p>
        </div>
      </div>
      <form action={action} className="mt-4 space-y-3">
        <label className="block">
          <span className="sr-only">New password</span>
          <input name="password" type="password" minLength={8} className="input-control" placeholder="New password" required />
        </label>
        {state.error && <p className="flex gap-2 text-[0.65rem] text-danger"><Info size={13} className="mt-0.5 shrink-0" /> {state.error}</p>}
        {state.message && <p className="flex gap-2 text-[0.65rem] text-success"><Check size={13} className="mt-0.5 shrink-0" /> {state.message}</p>}
        <button type="submit" disabled={pending} className="button-secondary w-full">
          {pending ? <><Loader2 size={14} className="animate-spin" /> Updating…</> : <>Update password <ArrowRight size={14} /></>}
        </button>
      </form>
    </div>
  );
}
