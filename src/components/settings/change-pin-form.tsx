"use client";

import { useActionState } from "react";
import { ArrowRight, Check, Info, KeyRound, Loader2 } from "lucide-react";
import { updatePinAction } from "@/lib/actions";
import { PIN_LENGTH } from "@/lib/identity";

export function ChangePinForm() {
  const [state, action, pending] = useActionState(updatePinAction, {});

  return (
    <div className="mt-5 border-t border-line pt-5">
      <div className="flex items-center gap-2.5">
        <KeyRound size={15} className="text-pine" />
        <div>
          <p className="text-xs font-bold text-ink">Change your PIN</p>
          <p className="text-[0.62rem] text-ink-faint">
            Your PIN is {PIN_LENGTH} digits. You need your current one to change it.
          </p>
        </div>
      </div>
      <form action={action} className="mt-4 space-y-3">
        <label className="block">
          <span className="sr-only">Current PIN</span>
          <input
            name="currentPin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={PIN_LENGTH}
            className="input-control tracking-[0.3em]"
            placeholder="Current PIN"
            required
          />
        </label>
        <label className="block">
          <span className="sr-only">New PIN</span>
          <input
            name="newPin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={PIN_LENGTH}
            className="input-control tracking-[0.3em]"
            placeholder="New PIN"
            required
          />
        </label>
        {state.error && <p className="flex gap-2 text-[0.65rem] text-danger"><Info size={13} className="mt-0.5 shrink-0" /> {state.error}</p>}
        {state.message && <p className="flex gap-2 text-[0.65rem] text-success"><Check size={13} className="mt-0.5 shrink-0" /> {state.message}</p>}
        <button type="submit" disabled={pending} className="button-secondary w-full">
          {pending ? <><Loader2 size={14} className="animate-spin" /> Updating…</> : <>Update PIN <ArrowRight size={14} /></>}
        </button>
      </form>
    </div>
  );
}
