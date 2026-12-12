import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  Check,
  Compass,
  HeartHandshake,
  Leaf,
  Pause,
  Target,
} from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import { BrandMark } from "@/components/brand-mark";

export const metadata: Metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="min-h-screen bg-canvas lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-pine-deep p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-32 -top-24 size-[30rem] rounded-full bg-[#377a5f]/35 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -right-20 size-[32rem] rounded-full border-[42px] border-white/[0.025]" />
        <div className="pointer-events-none absolute inset-0 dot-pattern opacity-15" />

        <div className="relative">
          <BrandMark inverse />
        </div>

        <div className="relative max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9fd0b8]">A calmer learning system</p>
          <h1 className="mt-5 text-balance font-display text-[clamp(3.2rem,5vw,5.5rem)] font-medium leading-[0.98]">
            Make progress feel natural.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-white/60">
            Short sessions. Adaptive challenge. Real mastery. No streak anxiety, point farming, or guilt.
          </p>
          <div className="mt-9 grid max-w-lg grid-cols-3 gap-3">
            {[
              { icon: Target, value: "1", label: "clear focus" },
              { icon: Brain, value: "4", label: "challenge levels" },
              { icon: Pause, value: "∞", label: "free pauses" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                <item.icon size={15} className="text-[#9fd0b8]" />
                <p className="mt-4 font-display text-2xl">{item.value}</p>
                <p className="mt-1 text-[0.62rem] font-semibold text-white/45">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2.5 text-xs text-white/45">
          <Leaf size={14} className="text-[#9fd0b8]" />
          Your effort should leave you feeling clearer.
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between lg:hidden">
          <BrandMark />
          <Link href="/" className="button-ghost">Home <ArrowRight size={14} /></Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <AuthForm
            initialMode={params.mode === "signup" ? "signup" : "signin"}
            next={params.next ?? ""}
          />
        </div>
        <div className="mx-auto flex max-w-md flex-wrap justify-center gap-x-5 gap-y-2 text-[0.62rem] font-semibold text-ink-faint">
          <span className="inline-flex items-center gap-1.5"><Check size={11} className="text-pine" /> No credit card</span>
          <span className="inline-flex items-center gap-1.5"><Compass size={11} className="text-pine" /> No leaderboards</span>
          <span className="inline-flex items-center gap-1.5"><HeartHandshake size={11} className="text-pine" /> No pressure</span>
        </div>
      </section>
    </main>
  );
}
