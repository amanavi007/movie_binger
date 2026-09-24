# Movie Binger

Movie Binger picks what to watch tonight, keeps a shared library of ratings and watchlists in sync
across Trakt, Simkl and Letterboxd, and lets a group of friends swipe together in a room until
everyone agrees on a film. It works as a guest with no sign-up, and installs as a PWA on mobile.

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4, design tokens as CSS variables |
| Database, auth, realtime | Supabase (Postgres + Auth + Realtime + RLS + `pg_cron`) |
| Auth providers | Google, Discord, and anonymous sign-in (guests) |
| LLM | Claude through `@anthropic-ai/sdk` |
| Movie data | TMDB (primary), OMDB (Rotten Tomatoes score only) |
| Tests | Vitest (unit and contract tests), Supabase local (RLS and trigger tests), Playwright (end-to-end) |
| Hosting | Vercel and Supabase, both on free tiers |

## Local setup

1. Have Docker running (Supabase's local stack runs in containers).
2. `npm install`
3. `npm run db:start` — starts the local Supabase stack.
4. `npm run db:env` — prints the local Supabase URL and keys in `.env.local` format. Paste the
   output into `.env.local`, next to your TMDB and OMDB keys.
5. `supabase db reset` — applies every migration to the local database.
6. `npm run dev`

Local Supabase Studio is at [http://127.0.0.1:54323](http://127.0.0.1:54323).

### Running without a TMDB key

```bash
npm run fake-tmdb
TMDB_BASE_URL=http://localhost:4010/3 npm run dev
```

`fake-tmdb` serves fixture movie data on port 4010, so you can run the app without a real TMDB key.

## Environment variables

See `.env.example` for the full list. In order:

- **Movie data:** `TMDB_API_KEY`, `OMDB_API_KEY`, and optionally `TMDB_BASE_URL` (points at the fake
  TMDB server during tests).
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` — get local values from `npm run db:env`.
- **Auth providers** (configured in `supabase/config.toml` via `env()`): `SUPABASE_AUTH_GOOGLE_CLIENT_ID`,
  `SUPABASE_AUTH_GOOGLE_SECRET`, `SUPABASE_AUTH_DISCORD_CLIENT_ID`, `SUPABASE_AUTH_DISCORD_SECRET`.
- **Server secrets:** `APP_SECRET` (32+ random chars — signs the guest-merge cookie),
  `CRON_SECRET` (shared with `pg_cron` via `private.app_config`), `TOKEN_ENCRYPTION_KEY`
  (32-byte base64, used by W1-integrations).
- **LLM:** `ANTHROPIC_API_KEY`, `RECOMMENDER_MODEL` (used by W1-recommender).
- **Integrations:** `TRAKT_CLIENT_ID`, `TRAKT_CLIENT_SECRET`, `SIMKL_CLIENT_ID`, `SIMKL_CLIENT_SECRET`
  (used by W1-integrations).

Never commit real values for any of these. `.env.local` is git-ignored and holds your own keys.

## Auth and guests

Every visitor becomes an anonymous guest on their first visit, so the app works with no sign-up.
Any redirect after sign-in — including linking a guest to a permanent account — goes through a
single hardened helper, `safeNext`, which rejects open redirects (absolute URLs, protocol-relative
URLs, control characters and dot-segment tricks).

When a guest signs in with Google or Discord, their guest data is merged into the permanent
account. The merge is authorized by a cookie that's HMAC-signed with `APP_SECRET` and expires
after 10 minutes, so it can't be replayed or forged.

Signed-in users can edit `display_name`, `avatar_url`, `region` and `letterboxd_username` on their
profile — nothing else.

## npm scripts

- `npm run dev` — start the Next.js dev server (Turbopack).
- `npm run build` — production build.
- `npm run start` — run the production build.
- `npm run lint` — ESLint, including the feature import-boundary rule.
- `npm run typecheck` — `tsc --noEmit`.
- `npm run test` — unit tests (Vitest, `unit` project).
- `npm run test:watch` — unit tests in watch mode.
- `npm run test:db` — database tests against local Supabase (RLS and trigger tests, Vitest `db` project).
- `npm run test:e2e` — Playwright end-to-end tests, across desktop, iPhone 15 and Pixel 7 projects.
  Needs the local Supabase stack running (`npm run db:start`) and Playwright's browsers installed
  once: `npx playwright install chromium webkit`.
- `npm run db:start` — start the local Supabase stack.
- `npm run db:reset` — reset the local database and re-apply every migration.
- `npm run db:types` — regenerate `src/lib/supabase/database.types.ts` from the local schema.
- `npm run db:env` — print local Supabase values in `.env.local` format.
- `npm run fake-tmdb` — serve fixture movie data on port 4010, for running or testing without a
  real TMDB key.

## Working on this repo: waves and ownership

The codebase is split into five independently owned features under `src/features/`: `tonight`,
`companion`, `integrations`, `recommender` and `rooms`. Each Wave 1 agent works in its own git
worktree, on its own branch (`revamp/w1-<name>`), and writes only inside its own `features/<name>/`,
its own `app/` routes and its own `app/api/<name>/` folder. Features talk to each other only
through `src/lib/contracts` — an ESLint `import/no-restricted-paths` rule fails the build if a
feature (or one of its app routes) imports another feature directly, by alias or relative path.

**Frozen paths.** Everything Wave 0 built is frozen for Wave 1 and read-only: `src/lib/**`,
`src/ui/**`, `src/shell/**`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/auth/**`,
`src/app/manifest.ts`, `src/app/icons/**`, `src/app/apple-icon.tsx`, `src/app/offline/**`,
`src/app/dev/**`, `src/proxy.ts`, `public/sw.js`, `supabase/**`, `tests/contracts/**`,
`tests/fixtures/**`, `tests/setup/**`, `eslint.config.mjs`, `vitest.config.mts`,
`playwright.config.ts`, `.github/**`, `scripts/check-frozen.sh`.

`scripts/check-frozen.sh <base-ref>` fails (exit 1) if a Wave 1 branch's diff touches any frozen
path; CI runs it against the base branch on every `revamp/w1-*` pull request.

If a Wave 1 agent needs a change to a frozen path, it doesn't edit the file — it appends a row to
its own feature's Contract Change Request log, `docs/superpowers/ccr/<feature>.md` (for example
[`docs/superpowers/ccr/rooms.md`](docs/superpowers/ccr/rooms.md)), on its own branch instead. One
file per feature keeps the five Wave 1 branches from conflicting. The Wave 2 integrator reviews and
applies these requests on `revamp/main`. The CCR logs are deliberately not frozen.

### How Wave 1 runs the contract suites

The cross-feature contracts in `src/lib/contracts` each have a reusable test suite in
`tests/contracts/`: `describeTasteContract`, `describeRecommendContract` and
`describeEmitContract`. Each takes a function that returns the implementation under test. The
`tests/contracts/*.contract.test.ts` files run them against whatever `registry` currently wires up.

A feature that implements a contract proves it by running the same suite against its own
implementation, in a file named `src/features/<name>/**/*.contract.test.ts`:

```ts
// src/features/recommender/recommend.contract.test.ts
import { describeRecommendContract } from "../../../tests/contracts/recommend.contract";
import { createRecommend } from "./recommend";

describeRecommendContract(() => createRecommend(/* real deps */));
```

These files run in the `db` Vitest project (`npm run test:db`, with `supabase start` running) and
are excluded from the unit project. Import the suites by relative path: there's no `@contracts`
alias, because `tsconfig.json` would need it too.

## Production notes

- **Migrations:** deploy with `supabase link --project-ref <ref>` once, then `supabase db push` to
  push new migrations to the hosted Supabase project.
- **Ops config:** after linking, set `private.app_config` values `app_url` (your deployed URL) and
  `cron_secret` (matches `CRON_SECRET`) — `pg_cron` jobs use these to call back into the app.
- **OAuth redirect URL** for both Google and Discord: `https://<project>.supabase.co/auth/v1/callback`.
- Add the deployed `/auth/callback` URL to the Supabase project's redirect allow-list.

## License

MIT
