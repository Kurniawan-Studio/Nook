import Link from "next/link";
import { ArrowRight, Brain, Check, Clock3, Sparkles } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-canvas">
      <nav className="border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="container-page flex h-16 items-center justify-between">
          <BrandMark />
          <Link href="/login?mode=signup" className="button-primary !min-h-10 !rounded-xl !px-4">
            Start <ArrowRight size={15} />
          </Link>
        </div>
      </nav>

      <section className="container-page grid min-h-[calc(100vh-16rem)] items-center gap-12 py-16 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="max-w-xl">
          <h1 className="text-balance font-display text-[clamp(2.6rem,6vw,4.6rem)] font-medium leading-[0.98] tracking-[-0.04em] text-ink">
            One idea at a time.
            <span className="block italic text-pine">Until it sticks.</span>
          </h1>
          <p className="mt-6 text-pretty text-base leading-7 text-ink-soft sm:text-lg">
            Short sessions that adapt to you. No streaks, no scores, no pressure.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/login?mode=signup" className="button-primary !min-h-[3.25rem] !rounded-xl !px-6">
              Start learning <ArrowRight size={17} />
            </Link>
            <Link href="/login" className="button-secondary !min-h-[3.25rem] !rounded-xl !px-6">
              I already have an account
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ink-faint">
            <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> No credit card</span>
            <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> No leaderboard</span>
            <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> Nothing to lose</span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-md lg:mx-0 lg:ml-auto">
          <div className="surface-raised rounded-[2rem] p-6 sm:p-8">
            <span className="grid size-11 place-items-center rounded-2xl bg-mint text-pine">
              <Brain size={20} />
            </span>
            <h2 className="mt-6 font-display text-3xl font-semibold">A session that adapts to you.</h2>
            <ul className="mt-6 space-y-4">
              {[
                { icon: Sparkles, text: "Questions get easier or harder based on your answers." },
                { icon: Clock3, text: "Ten minutes is enough. Stop whenever you want." },
                { icon: Check, text: "You see exactly what you understood — and what to revisit." },
              ].map((item) => (
                <li key={item.text} className="flex gap-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-canvas text-pine">
                    <item.icon size={15} />
                  </span>
                  <p className="pt-1.5 text-sm leading-6 text-ink-soft">{item.text}</p>
                </li>
              ))}
            </ul>
            <Link href="/login?mode=signup" className="button-primary mt-8 w-full !min-h-[3.1rem]">
              Try it with your own account <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-paper/70">
        <div className="container-page py-7 text-center text-xs font-semibold text-ink-faint">
          Create By NeoAwan Developer
        </div>
      </footer>
    </main>
  );
}
