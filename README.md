# NOOK

NOOK is a calm, adaptive learning platform where disciplined study feels genuinely satisfying—not punitive. It is built as a Vercel + Next.js 16 application with Supabase SQL as the secure data layer.

> Core promise: users finish a session thinking, *“I enjoyed learning, I genuinely understand more than before, and I want to continue improving.”*

## What is included

- **Enjoyable learning sessions** — one clear objective, short focused challenges, pause/resume, optional reflection, and a satisfying completion insight.
- **Evidence-based mastery** — skill mastery is a bounded 0–100 estimate updated from difficulty, correctness, confidence, hints, and time. There is no XP farming.
- **Adaptive challenge** — gentle, adaptive, and challenging modes choose the next difficulty without overwhelming users.
- **Positive feedback** — corrections are framed as useful discoveries, never shame.
- **User autonomy** — session length, difficulty, pace, breaks, goals, reminder time, and motion preferences are controllable.
- **Meaningful progression** — skill trees, stages, personal bests, and achievements that use only green, white, and grey.
- **Flow-first interface** — one primary action, minimal noise, clear next steps, and a distraction-free session route.
- **Ethical gamification** — no leaderboards, punitive streaks, artificial urgency, or infinite reward loops.
- **Responsive + accessible** — keyboard-visible focus, semantic labels, responsive layouts, and `prefers-reduced-motion` support.
- **Supabase-ready backend** — authenticated RPCs, RLS policies, profile triggers, goals, attempts, sessions, achievements, and activity events.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | One-line product introduction and a single call to action |
| `/login` | Username + 6-digit PIN auth (no email) |
| `/dashboard` | One focused next step, search, rhythm, and insights |
| `/learn` | Add, edit, delete and search your own material |
| `/material/[skillId]` | Distraction-free session on your own material |
| `/progress` | Mastery trajectory, concept progression, personal bests, achievements |
| `/settings` | Profile, session defaults, motion, privacy, PIN, download |
| `/api/progress` | Progress snapshot for the signed-in learner |
| `/api/health` | Deployment health check |
| `/auth/callback` | Session exchange endpoint |

Every learner starts at zero: no sample progress, no sample history, and no
questions are invented on the fly. NOOK ships no material of its own — every
topic a learner practises is built from material that learner added, in the
language that learner wrote it, and only that learner can see it.

### What the learner can do

- **Add** material and get concepts and questions built from it, in the same
  language and script.
- **Edit** material later; the questions are rebuilt from the new text.
- **Delete** material, with everything built from it.
- **Ask** anything and get an answer from their own material only — the search
  falls back to matching lines when the assistant is unavailable.
- **Download** all of their material as one readable file.
- **Practise** one concept at a time on a phone, with the original material one
  tap away and the discussion kept in reach.

For step-by-step GitHub, Supabase, and Vercel instructions, see [`DEPLOY.md`](DEPLOY.md).

## Quick start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Supabase

1. Create a Supabase project.
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) — it creates the tables, Row Level Security policies, the RPCs the app calls (`nook_dashboard_stats`, `complete_material_session`) and the milestones. It ships no material of its own: the shared content tables stay empty so every topic comes from the learner. Running it again is safe.
3. Copy `.env.example` to `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

4. In Supabase **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback`.
5. Run `npm run dev`.

`SUPABASE_SERVICE_ROLE_KEY` (the `sb_secret_…` key) is required so new accounts can be confirmed without an email, and must only be used on the server. Never prefix it with `NEXT_PUBLIC_`.

Optional: `GOOGLE_API_KEY` enables the in-session assistant (extra explanations and hints). The product works without it — every question keeps its own hint.

## Scripts

```bash
npm run dev        # Next.js development server
npm run build      # production build
npm run start      # serve production build
npm run lint       # ESLint
npm run typecheck  # TypeScript without emitting
npm test           # learning-engine tests
npm run db:apply   # apply supabase/schema.sql via Management API
```

## Vercel deployment

1. Push this repository to GitHub.
2. Import it into Vercel.
3. Set the environment variables above for Production (and Preview if desired).
4. Add the Vercel domain to Supabase **Site URL** and **Redirect URLs**.
5. Deploy. Keep the Supabase schema run once in the SQL editor.

`vercel.json` sets the framework, build command, install command, and Singapore region (`sin1`) for lower latency in Southeast Asia.

## Architecture

```text
src/
├── app/
│   ├── (app)/                 # authenticated-style app routes
│   │   ├── dashboard/
│   │   ├── learn/
│   │   ├── material/[skillId]/
│   │   ├── plan/
│   │   ├── progress/
│   │   └── settings/
│   ├── api/                   # progress + health
│   ├── auth/callback/         # Supabase exchange
│   ├── login/
│   └── layout.tsx             # global provider
├── components/                # shell, dashboard, session, charts, forms
├── lib/
│   ├── actions.ts             # validated Server Actions
│   ├── assistant.ts           # optional in-session assistant
│   ├── auth.ts                # cached current-user lookup
│   ├── data.ts                # server-side dashboard loader
│   ├── empty-state.ts         # honest zero state
│   ├── identity.ts            # username + PIN rules
│   ├── learning-engine.ts     # adaptive/mastery algorithms
│   └── supabase/              # browser, server, admin, proxy helpers
├── providers/app-provider.tsx # local-first state + Supabase sync
└── proxy.ts                   # Next 16 session refresh + route protection
supabase/
├── schema.sql                 # tables, RLS, triggers, RPCs (no bundled material)
└── migrations/                # paste-ready SQL steps for an existing project
```

## Mastery model

Mastery is intentionally not a reward counter:

- Correct answers contribute evidence weighted by challenge difficulty.
- Hint use and excessive hesitation modestly reduce evidence quality.
- Repetition of the same easy challenge has diminishing value.
- Confidence determines how quickly the estimate can move.
- Stage thresholds: `new → learning → independent → fluent → mastered`.
- Feedback celebrates conceptual movement and corrections, not raw activity.

## Product principles

- No punitive streak mechanics.
- No shame after mistakes.
- No leaderboards that discourage beginners.
- No manipulative engagement loops or artificial urgency.
- Rest does not erase mastery.
- Users control pace, duration, breaks, and goals.
- Achievements use green, white, and grey only.
- No bundled material: every topic comes from the learner, in their language.
- A learner's material stays private to them, on the server and in the database.
- The interface has to work on a phone first.

## License

MIT.
