# Deploying NOOK

This project is designed for **GitHub → Vercel → Supabase**.

## 1. Create the GitHub repository

```bash
cd /root/nook
git add .
git commit -m "Initial NOOK learning platform"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/nook.git
git push -u origin main
```

Never commit `.env.local`; `.gitignore` already excludes it.

## 2. Create Supabase

1. Create a project at https://supabase.com.
2. Open **SQL Editor**.
3. Paste and run the full contents of `supabase/schema.sql`, or use the Management API:

```bash
SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... npm run db:apply
```

The script is idempotent — running it twice is safe. It creates the shared
content tables (`learning_paths`, `skills`, `challenges`, `achievements`), the
per-user state tables, Row Level Security policies, the RPCs the app calls
(`nook_dashboard_stats`, `complete_material_session`) and the milestones.

**There is no bundled material.** The shared content tables stay empty on
purpose: every topic a learner practises is built from material that learner
added themselves or asked for. `supabase/migrations/002_no_system_material.sql`
empties any catalogue that was added before, and `supabase/schema.sql` already
ships without it.

The learner-owned material tables (`learning_materials`, `material_skills`,
`material_challenges`, `material_attempts`, `material_sessions`) and the
`complete_material_session` RPC live in `supabase/migrations/001_materials.sql`.
They are already included at the end of `supabase/schema.sql`, so pasting the
full schema is enough. If you applied `supabase/schema.sql` earlier, run
`supabase/migrations/001_materials.sql` on its own to add the material tables
without touching anything else.

If the SQL editor refuses the whole file, paste it in four smaller pieces —
each one is safe to run on its own and safe to run twice:

1. `supabase/migrations/001a_materials_tables.sql` — tables and indexes
2. `supabase/migrations/001b_materials_access.sql` — per-learner access rules
3. `supabase/migrations/001c_material_session.sql` — session commit
4. `supabase/migrations/001d_dashboard_stats.sql` — dashboard totals

### One more file to run on an existing database

`supabase/migrations/003_finish_and_simplify.sql` — paste it once into the SQL
editor. It:

- makes a wrong answer on learner-owned material count as a correction, so the
  "Useful corrections" number and the correction milestone stay truthful;
- stops the dashboard from reading the empty shared catalogue;
- removes the `learning_goals` table, because NOOK no longer keeps a separate
  list of goals.

It only replaces two functions and drops one empty table, changes no learner's
material, and is safe to run twice.

4. Open **Authentication → Providers → Email** and ensure it is enabled. Learners never see an email: the app maps a username + 6-digit PIN to an internal address, and the server key confirms accounts on the spot.
5. Open **Authentication → URL Configuration**:
   - Site URL: `https://YOUR-VERCEL-APP.vercel.app`
   - Redirect URL: `https://YOUR-VERCEL-APP.vercel.app/auth/callback`
6. Copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (formerly *anon public key*, `sb_publishable_…`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Secret key (formerly *service role key*, `sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY` (server only, never expose to the browser)

Deleting an account also removes everything it owned, including its material.
That is deliberate: a learner's notes never outlive their account.

## 3. Import into Vercel

1. New Project → import the GitHub repository.
2. Framework Preset: **Next.js**.
3. Build Command: `npm run build`
4. Install Command: `npm install`
5. Add environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
NEXT_PUBLIC_APP_URL=https://YOUR-VERCEL-APP.vercel.app
NEXT_PUBLIC_APP_NAME=NOOK
GOOGLE_API_KEY=...            # optional: in-session assistant
GOOGLE_API_KEY_2=...          # optional: a second key, used when the first is over its allowance
```

`GOOGLE_API_KEY` is only read on the server. It powers the assistant that
answers a learner's question, writes the study set when they press "Oke", and
gives extra explanations and hints. It never reaches the browser. Adding
`GOOGLE_API_KEY_2` (and `_3`) spreads the same work across keys: a key that is
momentarily over its allowance is skipped instead of failing the answer, and
the usage is shared between them.

6. Deploy.
7. After the first deployment, add the final production domain to Supabase URL Configuration and redeploy if necessary.

## 4. Verify

```bash
curl https://YOUR-VERCEL-APP.vercel.app/api/health
curl https://YOUR-VERCEL-APP.vercel.app/api/progress
```

Expected:

- `/api/health` → `{"status":"ok",...}`
- `/api/progress` → `mode:"anonymous"` before login, `mode:"live"` after login.

## 5. Enable GitHub auto-deploys

Vercel automatically creates deployments on pushes to the selected branch. Keep `main` protected and use pull requests for changes.

## Local production test

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```
