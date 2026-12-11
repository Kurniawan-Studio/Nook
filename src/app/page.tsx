import Link from "next/link";
import {
  ArrowRight,
  Brain,
  Check,
  Clock3,
  Compass,
  Gauge,
  HeartHandshake,
  Leaf,
  LockKeyhole,
  MoveUpRight,
  Pause,
  Play,
  Sparkles,
  Target,
  Waves,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

const principles = [
  {
    icon: Gauge,
    title: "Challenge that meets you",
    copy: "Difficulty adapts to demonstrated understanding—not random XP, speed, or streaks.",
    tint: "bg-mint",
  },
  {
    icon: HeartHandshake,
    title: "Progress without pressure",
    copy: "Mistakes reveal what to revisit. Missing a day never erases what you have learned.",
    tint: "bg-warm-white",
  },
  {
    icon: Compass,
    title: "You set the pace",
    copy: "Choose your session length, challenge mode, breaks, and the goal that matters to you.",
    tint: "bg-sand/60",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-canvas">
      <nav className="relative z-30 border-b border-line/80 bg-canvas/85 backdrop-blur-xl">
        <div className="container-page flex h-[4.5rem] items-center justify-between">
          <BrandMark />
          <div className="hidden items-center gap-7 text-sm font-semibold text-ink-soft md:flex">
            <a href="#approach" className="transition-colors hover:text-pine">How it works</a>
            <a href="#principles" className="transition-colors hover:text-pine">Principles</a>
            <Link href="/login" className="transition-colors hover:text-pine">Sign in</Link>
          </div>
          <Link href="/login?mode=signup" className="button-primary !min-h-10 !rounded-xl !px-4">
            Create account <ArrowRight size={15} />
          </Link>
        </div>
      </nav>

      <section className="relative">
        <div className="pointer-events-none absolute inset-0 hairline-grid [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -left-40 top-10 size-[32rem] rounded-full bg-mint/55 blur-3xl" />
        <div className="pointer-events-none absolute -right-44 top-28 size-[34rem] rounded-full bg-sand/40 blur-3xl" />

        <div className="container-page relative grid min-h-[calc(100vh-4.5rem)] items-center gap-16 py-20 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
          <div className="animate-rise max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-pine/15 bg-paper/80 px-3 py-1.5 text-xs font-bold text-pine shadow-sm">
              <Sparkles size={13} />
              Learning, without the pressure
            </div>
            <h1 className="text-balance font-display text-[clamp(3.25rem,7vw,6.9rem)] font-medium leading-[0.91] tracking-[-0.065em] text-ink">
              Make progress
              <span className="block italic text-pine">feel natural.</span>
            </h1>
            <p className="mt-8 max-w-xl text-pretty text-lg leading-8 text-ink-soft sm:text-xl">
              NOOK turns disciplined learning into focused, rewarding sessions—built around your pace, your goals, and the understanding you can actually demonstrate.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/login?mode=signup" className="button-primary !min-h-[3.25rem] !rounded-xl !px-6">
                Start learning <ArrowRight size={17} />
              </Link>
              <Link href="/api/demo" className="button-secondary !min-h-[3.25rem] !rounded-xl !px-5">
                <Play size={16} fill="currentColor" /> Try the demo
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-ink-faint">
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> No credit card</span>
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> No streak anxiety</span>
              <span className="inline-flex items-center gap-1.5"><Check size={13} className="text-pine" /> Progress that is real</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[35rem] lg:mx-0 lg:ml-auto">
            <div className="absolute -inset-8 rounded-[3rem] bg-mint/45 blur-2xl" />
            <div className="surface-raised animate-rise relative overflow-hidden rounded-[2rem] p-3 [animation-delay:120ms]">
              <div className="rounded-[1.45rem] bg-pine-deep p-5 text-white sm:p-7">
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div>
                    <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white/50">Current focus</p>
                    <p className="mt-1.5 font-display text-2xl">Sampling & Bias</p>
                  </div>
                  <button className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/10" aria-label="Pause preview">
                    <Pause size={15} fill="currentColor" />
                  </button>
                </div>

                <div className="py-7">
                  <div className="mb-5 flex items-center justify-between text-xs font-semibold text-white/60">
                    <span>Question 3 of 5</span>
                    <span>12 min remaining</span>
                  </div>
                  <div className="mb-7 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-[58%] rounded-full bg-white" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9fd0b8]">Apply the idea</p>
                  <h3 className="mt-3 text-balance font-display text-[1.75rem] leading-tight">
                    A survey reaches only people who already use the app. Which bias is most likely?
                  </h3>
                  <div className="mt-6 space-y-2.5">
                    <div className="rounded-xl border border-[#8fc7aa] bg-white/10 p-3.5 text-sm font-semibold">Undercoverage bias</div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3.5 text-sm text-white/65">Randomization error</div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3.5 text-sm text-white/65">Response variance</div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-white/[0.07] p-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center rounded-full bg-white/10 text-[#9fd0b8]"><Brain size={14} /></span>
                    <div>
                      <p className="text-xs font-bold">Take your time</p>
                      <p className="text-[0.68rem] text-white/45">Understanding matters more than speed</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-white/50">01:42</span>
                </div>
              </div>
            </div>

            <div className="surface absolute -bottom-7 -left-3 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex">
              <span className="grid size-9 place-items-center rounded-full bg-mint text-pine"><Target size={17} /></span>
              <div>
                <p className="text-xs font-bold text-ink">Understanding +6</p>
                <p className="text-[0.68rem] text-ink-faint">Sampling & Bias · 18 min</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-paper/70">
        <div className="container-page grid gap-px overflow-hidden py-2 sm:grid-cols-3">
          {[
            ["Adaptive", "Difficulty that responds to you"],
            ["Autonomous", "Your pace, your choices"],
            ["Meaningful", "Mastery, not point farming"],
          ].map(([title, copy]) => (
            <div key={title} className="flex items-center gap-4 px-3 py-6 sm:px-7">
              <span className="size-1.5 rounded-full bg-pine" />
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-0.5 text-xs text-ink-faint">{copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="approach" className="container-page py-24 sm:py-32">
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow">Designed for deep work</p>
          <h2 className="mt-4 text-balance font-display text-4xl font-medium leading-tight sm:text-6xl">
            One clear step at a time.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-7 text-ink-soft sm:text-lg">
            NOOK removes the noise around learning. Each session gives you a focused objective, thoughtful feedback, and a natural way to pause or continue.
          </p>
        </div>

        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {principles.map((principle, index) => (
            <article key={principle.title} className="surface group rounded-[1.6rem] p-7 transition-transform duration-300 hover:-translate-y-1">
              <div className={`grid size-12 place-items-center rounded-2xl ${principle.tint} text-pine`}>
                <principle.icon size={21} strokeWidth={1.8} />
              </div>
              <p className="mt-8 font-mono text-[0.68rem] font-bold text-pine">0{index + 1}</p>
              <h3 className="mt-3 font-display text-2xl font-semibold">{principle.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink-soft">{principle.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="principles" className="bg-pine-deep py-24 text-white sm:py-32">
        <div className="container-page grid items-center gap-14 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9fd0b8]">A calmer kind of progress</p>
            <h2 className="mt-5 text-balance font-display text-4xl font-medium leading-tight sm:text-6xl">
              Your effort should leave you feeling clearer.
            </h2>
            <p className="mt-6 max-w-xl text-pretty text-base leading-7 text-white/65 sm:text-lg">
              Every challenge is designed to reveal understanding. We celebrate corrections, clearer thinking, and personal bests—not empty activity.
            </p>
            <div className="mt-9 space-y-4">
              {[
                "No punitive streaks or lost progress",
                "No leaderboards for beginners",
                "No infinite rewards or artificial urgency",
                "A clear stop and resume whenever you need one",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm text-white/75">
                  <span className="grid size-6 place-items-center rounded-full bg-white/10 text-[#9fd0b8]"><Check size={13} /></span>
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute inset-8 rounded-full bg-[#5ba47f]/20 blur-3xl" />
            <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.055] p-6 backdrop-blur-sm sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-white/45">Session insight</p>
                  <h3 className="mt-2 font-display text-2xl">You corrected a misconception</h3>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#9fd0b8]/12 text-[#9fd0b8]"><Waves size={20} /></span>
              </div>
              <p className="mt-5 text-sm leading-6 text-white/60">
                Your answer showed that you now distinguish sampling bias from random error—a meaningful step toward independent understanding.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {[
                  ["42%", "Mastery", "from 36%"],
                  ["3", "Concepts", "reinforced"],
                  ["12m", "Focused", "no rushing"],
                ].map(([value, label, detail]) => (
                  <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.045] p-4">
                    <p className="font-display text-2xl text-white">{value}</p>
                    <p className="mt-1 text-[0.68rem] font-bold text-white/65">{label}</p>
                    <p className="mt-0.5 text-[0.62rem] text-white/35">{detail}</p>
                  </div>
                ))}
              </div>
              <div className="mt-7 flex items-center justify-between rounded-2xl bg-[#9fd0b8]/10 px-4 py-3 text-xs">
                <span className="font-bold text-[#b8ddca]">One concept understood</span>
                <span className="text-white/40">Keep going gently</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-24 sm:py-32">
        <div className="surface relative overflow-hidden rounded-[2rem] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="pointer-events-none absolute inset-0 dot-pattern opacity-35" />
          <div className="pointer-events-none absolute -bottom-28 left-1/2 size-80 -translate-x-1/2 rounded-full bg-mint blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint text-pine"><Leaf size={22} /></span>
            <h2 className="mt-6 text-balance font-display text-4xl font-medium sm:text-5xl">Start with one focused session.</h2>
            <p className="mx-auto mt-4 max-w-xl text-pretty leading-7 text-ink-soft">You can explore the full experience in demo mode. No account or pressure required.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/login?mode=signup" className="button-primary !min-h-[3.25rem] !rounded-xl !px-6">
                Enter your learning space <MoveUpRight size={17} />
              </Link>
              <Link href="/api/demo" className="button-secondary !min-h-[3.25rem] !rounded-xl !px-6">
                Try the demo first
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-semibold text-ink-faint">
              <span className="inline-flex items-center gap-1.5"><Clock3 size={13} /> 10–30 minute sessions</span>
              <span className="inline-flex items-center gap-1.5"><LockKeyhole size={13} /> Your progress, your pace</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line bg-paper/70">
        <div className="container-page flex flex-col items-center justify-between gap-5 py-8 sm:flex-row">
          <BrandMark />
          <p className="text-xs text-ink-faint">Disciplined learning. Enjoyably done.</p>
          <div className="flex gap-5 text-xs font-semibold text-ink-soft">
            <Link href="/login" className="hover:text-pine">Sign in</Link>
            <Link href="/api/demo" className="hover:text-pine">Demo</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
