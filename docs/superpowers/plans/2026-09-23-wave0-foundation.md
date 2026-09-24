# Wave 0: Foundation, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan one task at a time. Steps use checkbox syntax (`- [ ]`) so you can track progress.

**Goal:** Build the foundation that the five Wave 1 feature agents will work on in parallel:
- the full Supabase schema, with RLS, room logic, cron jobs and guest-account merging
- typed TMDB/OMDB access and a movie cache
- frozen shared contracts, with a reference implementation and contract tests for each
- the "Midnight Projection + Marquee" design system
- a mobile-first PWA app shell
- the CI workflow and the rule that keeps features from importing each other

**Architecture:**
- Next.js 16 App Router on top of Supabase (Postgres, Auth, Realtime).
- Shared code lives in frozen paths: `src/lib`, `src/ui`, `src/shell`, `supabase/`, `tests/contracts`.
- Features plug in through `src/lib/contracts/registry.ts`.
- Every piece of logic is a pure function or a factory that takes its dependencies as arguments, so it can be unit tested without a network.

**Tech Stack:** Next.js 16.1, React 19.2, TypeScript (strict), Tailwind CSS 4, Supabase (`@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI and local Docker stack), Vitest 3, Testing Library, MSW 2, Playwright, `pg` for direct database checks, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-09-23-movie-binger-revamp-design.md`. Read §3, §3a, §4, §5, §6, §8, §9 and §10 (Wave 0) before starting.

## Global Constraints

- **Branch:** all Wave 0 work is committed to `revamp/main`. Commit at the end of every task, and end each commit message with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **TypeScript:** `strict` mode, no `any`. Use `unknown` and narrow it. The path alias is `@/*` → `src/*`.
- **Ratings:** from 0.5 to 5 in half steps. The value `null` means "not rated".
- **Colours:** ink `#0b0a0d`, paper `#f3e9da`, amber `#d9b27c`, neon `#ffcf6b`, neon-red `#ff5a4f`, bulb `#e8b04a`.
- **Fonts:** Fraunces (display), Inter (UI), Bebas Neue (marquee only).
- **The marquee style** (bulbs, neon, Bebas Neue) is used only inside the `Marquee` component. Never apply it anywhere else.
- **Motion:** every animation respects `prefers-reduced-motion`.
- **Mobile first:** design at 390 px wide first; touch targets are at least 44 px; use `100dvh` and `env(safe-area-inset-*)`.
- **Default region:** `'US'`.
- **Recommender model:** `claude-opus-5`. Wave 0 never calls it; it only installs the SDK.
- **Frozen after Wave 0.** Wave 1 agents may not edit these paths:
  - `src/lib/**`, `src/ui/**`, `src/shell/**`
  - `src/app/layout.tsx`, `src/app/globals.css`, `src/app/auth/**`, `src/app/manifest.ts`, `src/app/icons/**`, `src/app/apple-icon.tsx`, `src/app/offline/**`, `src/app/dev/**`
  - `src/proxy.ts`, `public/sw.js`
  - `supabase/**`, `tests/contracts/**`, `tests/fixtures/**`, `tests/setup/**`
  - `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`, `.github/**`, `scripts/check-frozen.sh`
- **Never overwrite the user's `.env.local`.** It holds their real TMDB and OMDB keys. Scripts may only print values for the user to paste in.

## File map

| Path | Responsibility |
|---|---|
| `vitest.config.mts`, `tests/setup/*` | Test runner config with two projects: `unit` (pure logic and components) and `db` (needs the local Supabase stack) |
| `supabase/config.toml` | Local auth settings: anonymous sign-in, manual identity linking, Google and Discord |
| `supabase/migrations/20260923000001_core.sql` | Enums, profiles, the movie cache, companion and integration tables, RLS, profile triggers |
| `supabase/migrations/20260923000002_rooms.sql` | Room tables, RLS, the match trigger, and the `room_join`, `room_progress`, `room_start_vote` and `room_close_vote` RPCs |
| `supabase/migrations/20260923000003_ops.sql` | `pg_cron` jobs, `private.app_config`, and the `merge_guest` function |
| `src/lib/env.ts` | Reads environment variables lazily and fails with a clear error if one is missing |
| `src/lib/supabase/{server,browser,admin}.ts`, `database.types.ts` | Supabase clients and the generated database types |
| `src/proxy.ts` | Refreshes the Supabase session on each request (Next 16's name for middleware) |
| `src/lib/errors.ts` | `ApiError`, the `route()` wrapper and `readApiError()` |
| `src/lib/tmdb/*` | Typed TMDB client with retries, and the mapping from TMDB details to a `movies` row |
| `src/lib/omdb/index.ts` | Rotten Tomatoes score lookup; optional and never throws |
| `src/lib/movies/*` | Movie service: reads the cache first, applies TTLs, falls back to stale data on failure |
| `src/lib/contracts/*` | Frozen types, rating conversion, event-to-outbox mapping, reference implementations, `registry`, `LibraryActions` |
| `src/lib/auth/guest-cookie.ts` | HMAC-signed cookie that remembers a guest's ID so their data can be merged after sign-in |
| `src/app/auth/{sign-in,callback}/route.ts` | OAuth start, identity linking, and the guest merge |
| `src/ui/*` | Design tokens and primitive components |
| `src/shell/*` | Top nav, bottom tabs, `AuthBootstrap`, `InstallHint`, `RegisterServiceWorker`, `SignInSheet` |
| `src/app/{layout,page}.tsx`, stub routes | App shell; the home page shows fallback picks until Wave 1 replaces it |
| `src/app/manifest.ts`, `src/app/icons/[name]/route.tsx`, `src/app/apple-icon.tsx`, `public/sw.js`, `src/app/offline/page.tsx` | PWA files |
| `tests/fixtures/tmdb-data.ts`, `tests/fixtures/msw.ts`, `scripts/fake-tmdb.ts` | Fake TMDB data, shared by MSW (for tests) and a standalone server (for end-to-end runs) |
| `eslint.config.mjs`, `scripts/check-frozen.sh`, `.github/workflows/ci.yml`, `playwright.config.ts`, `e2e/*` | Checks that keep the parallel work honest |

---

### Task 1: Clean baseline and test tooling

**Files:**
- Delete: `src/components/CozyCarousel.tsx`, `src/app/api/popular/route.ts`, `src/app/api/poster/route.ts`, `src/app/api/search/route.ts`, `src/app/api/recommend/route.ts`, `dev.log`
- Modify: `src/app/page.tsx` (replace it with a placeholder), `package.json`, `.gitignore`, `next.config.ts`
- Create: `vitest.config.mts`, `tests/setup/unit.ts`, `tests/stubs/empty.ts`, `tests/unit/sanity.test.ts`, `.env.example`

**Interfaces:**
- Produces:
  - `npm run test` runs the `unit` project.
  - `npm run test:db` runs the `db` project; Task 2 adds its setup.
  - `npm run typecheck`.
  - The import alias `server-only` resolves to an empty module inside Vitest.

The legacy code stays in git history, at commit `2bcabdf`. Task 10 ports its mood-to-genre map.

- [ ] **Step 1: Delete the legacy code**

```bash
git rm -q src/components/CozyCarousel.tsx src/app/api/popular/route.ts src/app/api/poster/route.ts src/app/api/search/route.ts src/app/api/recommend/route.ts dev.log
```

- [ ] **Step 2: Replace `src/app/page.tsx` with a placeholder** (Task 17 replaces this properly)

```tsx
export default function Home() {
  return <main className="p-6">Movie Binger — rebuilding.</main>;
}
```

- [ ] **Step 3: Install dependencies**

Install everything Wave 1 is known to need now. Parallel agents that each add dependencies would otherwise cause lockfile conflicts.

```bash
npm install @supabase/supabase-js @supabase/ssr @anthropic-ai/sdk zod server-only qrcode.react jszip papaparse fast-xml-parser
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw @playwright/test pg @types/pg @types/papaparse tsx
```

- [ ] **Step 4: Add the scripts to `package.json`**

Replace the `"scripts"` block with:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint",
  "typecheck": "tsc --noEmit",
  "test": "vitest run --project unit",
  "test:watch": "vitest --project unit",
  "test:db": "vitest run --project db",
  "test:e2e": "playwright test",
  "db:start": "supabase start",
  "db:reset": "supabase db reset",
  "db:types": "supabase gen types typescript --local > src/lib/supabase/database.types.ts",
  "db:env": "bash scripts/print-supabase-env.sh",
  "fake-tmdb": "tsx scripts/fake-tmdb.ts"
}
```

- [ ] **Step 5: Create `vitest.config.mts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": r("./src"),
      "server-only": r("./tests/stubs/empty.ts"),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.{ts,tsx}"],
          environment: "node",
          setupFiles: ["tests/setup/unit.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["tests/db/**/*.test.ts", "tests/contracts/**/*.test.ts"],
          environment: "node",
          globalSetup: ["tests/setup/db-global.ts"],
          setupFiles: ["tests/setup/db.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
```

- [ ] **Step 6: Create the setup files and the stub**

`tests/setup/unit.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

`tests/stubs/empty.ts`:
```ts
export {};
```

`tests/unit/sanity.test.ts`:
```ts
import { describe, expect, it } from "vitest";

describe("tooling", () => {
  it("runs tests", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Run the unit tests**

Run: `npm run test`
Expected: PASS, 1 test.

- [ ] **Step 8: Create `.env.example` and update `.gitignore`**

Posters come from the TMDB CDN, which is already sized, so turn off image optimisation in `next.config.ts`. This also avoids Vercel's image-optimisation quota. Add `unoptimized: true` inside `images`:

```ts
images: {
  unoptimized: true,
  remotePatterns: [{ protocol: "https", hostname: "image.tmdb.org", pathname: "/t/p/**" }],
},
```

`.env.example`:
```env
# Movie data
TMDB_API_KEY=
OMDB_API_KEY=
# Optional: point at the fake TMDB server during tests (npm run fake-tmdb)
TMDB_BASE_URL=

# Supabase (local values: npm run db:env)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Auth providers (configured in supabase/config.toml via env())
SUPABASE_AUTH_GOOGLE_CLIENT_ID=
SUPABASE_AUTH_GOOGLE_SECRET=
SUPABASE_AUTH_DISCORD_CLIENT_ID=
SUPABASE_AUTH_DISCORD_SECRET=

# Server secrets
APP_SECRET=            # 32+ random chars; signs the guest-merge cookie
CRON_SECRET=           # shared with pg_cron via private.app_config
TOKEN_ENCRYPTION_KEY=  # 32-byte base64; used by W1-integrations

# LLM (used by W1-recommender)
ANTHROPIC_API_KEY=
RECOMMENDER_MODEL=claude-opus-5

# Integrations (used by W1-integrations)
TRAKT_CLIENT_ID=
TRAKT_CLIENT_SECRET=
SIMKL_CLIENT_ID=
SIMKL_CLIENT_SECRET=
```

Append this to `.gitignore`:
```
# local supabase + test output
supabase/.branches
supabase/.temp
/test-results
/playwright-report
```

Then check that `.env.local` is ignored:

Run: `git check-ignore .env.local`
Expected: it prints `.env.local`. If it prints nothing, add `.env*.local` to `.gitignore`.

- [ ] **Step 9: Run typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: both exit with code 0. The legacy `any` errors went away with the deleted files.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: clear legacy prototype, add vitest tooling and env template

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Supabase core schema, RLS, and the database test harness

**Files:**
- Create: `supabase/config.toml` (via `supabase init`, then edit it), `supabase/migrations/20260923000001_core.sql`, `tests/setup/db-global.ts`, `tests/setup/db.ts`, `tests/db/helpers.ts`, `tests/db/core-rls.test.ts`, `scripts/print-supabase-env.sh`, `src/lib/supabase/database.types.ts` (generated)

**Interfaces:**
- Produces:
  - The tables `profiles`, `movies`, `ratings`, `watches`, `watchlist`, `recommendations`, `connections` and `sync_outbox`, plus all enums.
  - Test helpers `admin`, `newUser()`, `sql()`.
  - Environment variables that `db-global` loads from `supabase status`.
- **Test users:** `newUser()` returns `{ id: string; client: SupabaseClient<Database> }`, signed in with a password. `newGuest()` returns the same shape, signed in anonymously.

- [ ] **Step 1: Initialise Supabase and start the local stack** (Docker must be running)

```bash
supabase init   # answer "N" to the VS Code / IntelliJ prompts
supabase start
```
Expected: it prints the local `API URL`, `DB URL`, `anon key` and `service_role key`.

- [ ] **Step 2: Configure auth in `supabase/config.toml`**

Edit the existing `[auth]` section so these keys have these values:

```toml
[auth]
site_url = "http://localhost:3000"
additional_redirect_urls = ["http://localhost:3000/auth/callback", "http://127.0.0.1:3000/auth/callback"]
enable_anonymous_sign_ins = true
enable_manual_linking = true
```

Then add these blocks. Each one replaces the commented-out example of the same provider, if there is one.

```toml
[auth.external.google]
enabled = true
client_id = "env(SUPABASE_AUTH_GOOGLE_CLIENT_ID)"
secret = "env(SUPABASE_AUTH_GOOGLE_SECRET)"
redirect_uri = ""
skip_nonce_check = true

[auth.external.discord]
enabled = true
client_id = "env(SUPABASE_AUTH_DISCORD_CLIENT_ID)"
secret = "env(SUPABASE_AUTH_DISCORD_SECRET)"
redirect_uri = ""
```

Run: `supabase stop && supabase start`
Expected: the stack starts. If the CLI complains that the `env(...)` values are empty, add placeholder values for the four provider variables to `supabase/.env`; the file is created by `supabase init` and is git-ignored.

- [ ] **Step 3: Write `scripts/print-supabase-env.sh`**

```bash
#!/usr/bin/env bash
# Prints local Supabase values in .env.local format. Paste them into .env.local yourself —
# this script never writes to it.
set -euo pipefail
eval "$(supabase status -o env)"
echo "NEXT_PUBLIC_SUPABASE_URL=${API_URL}"
echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY:-${PUBLISHABLE_KEY:-}}"
echo "SUPABASE_SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY:-${SECRET_KEY:-}}"
```

Run: `chmod +x scripts/print-supabase-env.sh && npm run db:env`
Expected: it prints three lines with the local values.

- [ ] **Step 4: Write the database test harness**

`tests/setup/db-global.ts`:
```ts
import { execSync } from "node:child_process";

// Load local Supabase connection details into process.env before the test workers start;
// the workers inherit these values.
export default function setup() {
  let out: string;
  try {
    out = execSync("supabase status -o env", { encoding: "utf8" });
  } catch {
    throw new Error("Local Supabase is not running. Start it with `npm run db:start`.");
  }
  const vars: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) vars[m[1]] = m[2];
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = vars.API_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = vars.ANON_KEY ?? vars.PUBLISHABLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = vars.SERVICE_ROLE_KEY ?? vars.SECRET_KEY;
  process.env.SUPABASE_DB_URL = vars.DB_URL;
  process.env.APP_SECRET ??= randomBytes(32).toString("hex"); // from node:crypto
}
```

`tests/setup/db.ts` (Task 7 adds MSW here):
```ts
import { beforeAll } from "vitest";

beforeAll(() => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("db-global setup did not run");
});
```

`tests/db/helpers.ts`:
```ts
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Client as PgClient } from "pg";
import type { Database } from "@/lib/supabase/database.types";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = () => process.env.SUPABASE_SERVICE_ROLE_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export type TestUser = { id: string; client: SupabaseClient<Database> };

export const admin = () => createClient<Database>(url(), service(), opts);

export async function newUser(): Promise<TestUser> {
  const email = `u-${crypto.randomUUID()}@test.local`;
  const password = "password-123!";
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const client = createClient<Database>(url(), anon(), opts);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

export async function newGuest(): Promise<TestUser> {
  const client = createClient<Database>(url(), anon(), opts);
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  return { id: data.user!.id, client };
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const pg = new PgClient({ connectionString: process.env.SUPABASE_DB_URL });
  await pg.connect();
  try {
    const res = await pg.query(text, params);
    return res.rows as T[];
  } finally {
    await pg.end();
  }
}
```

- [ ] **Step 5: Write the failing RLS tests** in `tests/db/core-rls.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { admin, newGuest, newUser } from "./helpers";

describe("core schema + RLS", () => {
  it("creates a profile for new users and marks guests", async () => {
    const u = await newUser();
    const g = await newGuest();
    const { data } = await admin().from("profiles").select("id,is_guest,region").in("id", [u.id, g.id]);
    const byId = Object.fromEntries((data ?? []).map((p) => [p.id, p]));
    expect(byId[u.id]).toMatchObject({ is_guest: false, region: "US" });
    expect(byId[g.id]).toMatchObject({ is_guest: true });
  });

  it("lets a user manage only their own ratings", async () => {
    const a = await newUser();
    const b = await newUser();
    const ins = await a.client.from("ratings").insert({ user_id: a.id, tmdb_id: 603, rating: 4.5 });
    expect(ins.error).toBeNull();
    const asB = await b.client.from("ratings").select("*").eq("user_id", a.id);
    expect(asB.data).toEqual([]);
    const forge = await b.client.from("ratings").insert({ user_id: a.id, tmdb_id: 604, rating: 3 });
    expect(forge.error).not.toBeNull();
  });

  it("rejects ratings that are not half-steps in 0.5..5", async () => {
    const a = await newUser();
    for (const [i, rating] of [0, 0.3, 5.5, 2.25].entries()) {
      const { error } = await a.client.from("ratings").insert({ user_id: a.id, tmdb_id: 700 + i, rating });
      expect(error, `rating ${rating}`).not.toBeNull();
    }
  });

  it("isolates watches, watchlist, recommendations", async () => {
    const a = await newUser();
    const b = await newUser();
    await a.client.from("watches").insert({ user_id: a.id, tmdb_id: 1, watched_at: "2026-09-01" });
    await a.client.from("watchlist").insert({ user_id: a.id, tmdb_id: 2 });
    await a.client.from("recommendations").insert({ user_id: a.id, tmdb_id: 3, reason: "x", context: {} });
    for (const table of ["watches", "watchlist", "recommendations"] as const) {
      const { data } = await b.client.from(table).select("*").eq("user_id", a.id);
      expect(data, table).toEqual([]);
    }
  });

  it("hides connections and sync_outbox from clients entirely", async () => {
    const a = await newUser();
    await admin().from("connections").insert({ user_id: a.id, provider: "trakt", access_token: "secret" });
    const { data } = await a.client.from("connections").select("*");
    expect(data).toEqual([]);
    const write = await a.client.from("sync_outbox").insert({ user_id: a.id, provider: "trakt", action: "watched", payload: {} });
    expect(write.error).not.toBeNull();
  });

  it("lets everyone read movies but only the service role write them", async () => {
    const a = await newUser();
    const w = await a.client.from("movies").insert({ tmdb_id: 42, title: "Nope" });
    expect(w.error).not.toBeNull();
    await admin().from("movies").upsert({ tmdb_id: 43, title: "Yes" });
    const r = await a.client.from("movies").select("title").eq("tmdb_id", 43).single();
    expect(r.data?.title).toBe("Yes");
  });
});
```

- [ ] **Step 6: Run the tests to confirm they fail**

Run: `npm run test:db`
Expected: it fails with a TypeScript import error, because `database.types.ts` doesn't exist yet. Create an empty placeholder with `echo 'export type Database = any;' > src/lib/supabase/database.types.ts` so the tests can load. After that, the tests should fail with `relation "public.profiles" does not exist` or similar.

- [ ] **Step 7: Write the migration** `supabase/migrations/20260923000001_core.sql`

```sql
-- Core schema: enums, identity, movie cache, companion, integrations.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create type public.sync_source as enum ('app', 'trakt', 'simkl', 'letterboxd');
create type public.rec_feedback as enum ('saved', 'dismissed', 'watched');
create type public.connection_status as enum ('active', 'needs_reauth', 'disconnected');
create type public.outbox_action as enum ('rating_set', 'rating_removed', 'watched', 'watchlist_add', 'watchlist_remove');
create type public.outbox_status as enum ('pending', 'done', 'failed');

-- identity -------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  region text not null default 'US',
  is_guest boolean not null default false,
  letterboxd_username text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url, is_guest)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.is_anonymous, false)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_upgraded() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set is_guest = false,
         display_name = coalesce(display_name, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
         avatar_url = coalesce(avatar_url, new.raw_user_meta_data ->> 'avatar_url')
   where id = new.id;
  return new;
end $$;
create trigger on_auth_user_upgraded after update of is_anonymous on auth.users
  for each row when (old.is_anonymous and not new.is_anonymous)
  execute function private.handle_user_upgraded();

-- movie cache ----------------------------------------------------------------
create table public.movies (
  tmdb_id integer primary key,
  imdb_id text,
  title text not null,
  year integer,
  runtime integer,
  overview text,
  genres jsonb not null default '[]',
  keywords jsonb not null default '[]',
  directors jsonb not null default '[]',
  top_cast jsonb not null default '[]',
  poster_path text,
  backdrop_path text,
  trailer_key text,
  rt_score text,
  providers jsonb not null default '{}',
  details_fetched_at timestamptz,
  providers_fetched_at timestamptz
);
alter table public.movies enable row level security;
create policy "movies: public read" on public.movies for select to anon, authenticated using (true);

-- companion ------------------------------------------------------------------
create table public.ratings (
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  rating numeric(2,1) not null check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  liked boolean not null default false,
  source public.sync_source not null default 'app',
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create table public.watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  watched_at date not null,
  source public.sync_source not null default 'app',
  external_id text,
  unique (user_id, source, external_id)
);
create index watches_user_idx on public.watches (user_id, watched_at desc);

create table public.watchlist (
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  added_at timestamptz not null default now(),
  source public.sync_source not null default 'app',
  primary key (user_id, tmdb_id)
);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  reason text,
  context jsonb not null default '{}',
  feedback public.rec_feedback,
  created_at timestamptz not null default now()
);
create index recommendations_user_idx on public.recommendations (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['ratings', 'watches', 'watchlist', 'recommendations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "%1$s: own rows" on public.%1$I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- integrations (service role only: RLS on, no policies) ----------------------
create table public.connections (
  user_id uuid not null references auth.users on delete cascade,
  provider public.sync_source not null check (provider <> 'app'),
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  external_username text,
  last_synced_at timestamptz,
  status public.connection_status not null default 'active',
  primary key (user_id, provider)
);
alter table public.connections enable row level security;

create table public.sync_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  provider public.sync_source not null,
  action public.outbox_action not null,
  payload jsonb not null default '{}',
  attempts integer not null default 0,
  status public.outbox_status not null default 'pending',
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);
create index sync_outbox_due_idx on public.sync_outbox (status, next_attempt_at);
alter table public.sync_outbox enable row level security;
```

- [ ] **Step 8: Apply the migration, generate types and run the tests**

```bash
supabase db reset
npm run db:types
npm run test:db
```
Expected: all 6 tests in `core-rls.test.ts` pass.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat(db): core schema with RLS, profile triggers, db test harness

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Rooms schema, match trigger, and room RPCs

**Files:**
- Create: `supabase/migrations/20260923000002_rooms.sql`, `tests/db/rooms.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (regenerate)

**Interfaces:**
- Consumes: the `newUser` and `admin` helpers from Task 2.
- Produces:
  - Tables: `rooms`, `room_members`, `room_deck`, `room_swipes`, `room_votes`, and the `room_status` enum.
  - RPC `room_join(p_code text, p_nickname text) → uuid`.
  - RPC `room_progress(p_room_id uuid) → table(user_id uuid, nickname text, swiped int)`.
  - RPC `room_start_vote(p_room_id uuid) → table(tmdb_id int, yes_count int)`.
  - RPC `room_close_vote(p_room_id uuid) → void`.
  - Realtime publishes changes to `rooms` and `room_members`.

> Spec deviation: Postgres doesn't allow `now()` in an index predicate, so the unique index on the room code is `where status <> 'decided'`. Expired rooms are deleted every hour (Task 4), and W1-rooms retries code generation if a new code collides.

- [ ] **Step 1: Write the failing tests** in `tests/db/rooms.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { admin, newUser, type TestUser } from "./helpers";

let codeSeq = 0;
function nextCode() {
  const n = (Date.now() + codeSeq++) % 456976; // 26^4
  return [3, 2, 1, 0].map((p) => String.fromCharCode(65 + (Math.floor(n / 26 ** p) % 26))).join("");
}

async function roomWith(n: number) {
  const users: TestUser[] = [];
  for (let i = 0; i < n; i++) users.push(await newUser());
  const [host] = users;
  const code = nextCode();
  const { data: room, error } = await host.client
    .from("rooms").insert({ code, host_id: host.id, settings: { mood: "chill" } }).select().single();
  if (error) throw error;
  for (const [i, u] of users.entries()) {
    const j = await u.client.rpc("room_join", { p_code: code.toLowerCase(), p_nickname: `p${i}` });
    if (j.error) throw j.error;
    expect(j.data).toBe(room.id);
  }
  await admin().from("room_deck").insert([101, 102, 103, 104].map((tmdb_id, position) => ({ room_id: room.id, position, tmdb_id })));
  await admin().from("rooms").update({ status: "swiping" }).eq("id", room.id);
  return { room, users };
}

describe("rooms", () => {
  it("only members can see a room and its members", async () => {
    const { room } = await roomWith(2);
    const outsider = await newUser();
    const r = await outsider.client.from("rooms").select("*").eq("id", room.id);
    expect(r.data).toEqual([]);
    const m = await outsider.client.from("room_members").select("*").eq("room_id", room.id);
    expect(m.data).toEqual([]);
  });

  it("room_join rejects unknown codes", async () => {
    const u = await newUser();
    const { error } = await u.client.rpc("room_join", { p_code: "ZZZZ", p_nickname: "x" });
    expect(error).not.toBeNull();
  });

  it("swipes are private: members cannot read each other's swipes", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await a.client.from("room_swipes").insert({ room_id: room.id, user_id: a.id, tmdb_id: 101, yes: false });
    const seen = await b.client.from("room_swipes").select("*").eq("room_id", room.id);
    expect(seen.data).toEqual([]);
  });

  it("room_progress returns counts only", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await a.client.from("room_swipes").insert([
      { room_id: room.id, user_id: a.id, tmdb_id: 101, yes: true },
      { room_id: room.id, user_id: a.id, tmdb_id: 102, yes: false },
    ]);
    const { data } = await b.client.rpc("room_progress", { p_room_id: room.id });
    const rows = (data ?? []).sort((x, y) => x.nickname.localeCompare(y.nickname));
    expect(rows).toEqual([
      { user_id: a.id, nickname: "p0", swiped: 2 },
      { user_id: b.id, nickname: "p1", swiped: 0 },
    ]);
    expect(Object.keys(rows[0])).not.toContain("yes");
  });

  it("a unanimous yes decides the room", async () => {
    const { room, users } = await roomWith(3);
    for (const u of users) {
      await u.client.from("room_swipes").insert({ room_id: room.id, user_id: u.id, tmdb_id: 103, yes: true });
    }
    const { data } = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(data).toEqual({ status: "decided", winner_tmdb_id: 103 });
  });

  it("no match -> vote -> tiebreak by yes-count then deck position", async () => {
    const { room, users: [a, b, c] } = await roomWith(3);
    const swipe = (u: TestUser, tmdb_id: number, yes: boolean) =>
      u.client.from("room_swipes").insert({ room_id: room.id, user_id: u.id, tmdb_id, yes });
    // 101: 2 yes, 102: 2 yes, 103: 1 yes, 104: 0 yes
    await swipe(a, 101, true); await swipe(b, 101, true); await swipe(c, 101, false);
    await swipe(a, 102, true); await swipe(b, 102, false); await swipe(c, 102, true);
    await swipe(a, 103, false); await swipe(b, 103, true); await swipe(c, 103, false);
    const top = await a.client.rpc("room_start_vote", { p_room_id: room.id });
    expect(top.data?.map((r) => r.tmdb_id)).toEqual([101, 102, 103]);
    // vote 102, 101, 103 -> 1 vote each; tiebreak yes-count (101=102=2) then position -> 101
    await a.client.from("room_votes").insert({ room_id: room.id, user_id: a.id, tmdb_id: 102 });
    await b.client.from("room_votes").insert({ room_id: room.id, user_id: b.id, tmdb_id: 101 });
    let r = await admin().from("rooms").select("status").eq("id", room.id).single();
    expect(r.data?.status).toBe("voting");
    await c.client.from("room_votes").insert({ room_id: room.id, user_id: c.id, tmdb_id: 103 });
    r = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(r.data).toEqual({ status: "decided", winner_tmdb_id: 101 });
  });

  it("only the host can close a vote early", async () => {
    const { room, users: [host, other] } = await roomWith(2);
    await host.client.rpc("room_start_vote", { p_room_id: room.id });
    await other.client.from("room_votes").insert({ room_id: room.id, user_id: other.id, tmdb_id: 104 });
    const denied = await other.client.rpc("room_close_vote", { p_room_id: room.id });
    expect(denied.error).not.toBeNull();
    await host.client.rpc("room_close_vote", { p_room_id: room.id });
    const r = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(r.data).toEqual({ status: "decided", winner_tmdb_id: 104 });
  });
});
```

- [ ] **Step 2: Run the tests to confirm they fail**

Run: `npm run test:db -- tests/db/rooms.test.ts`
Expected: FAIL. The `rooms` table doesn't exist yet.

- [ ] **Step 3: Write the migration** `supabase/migrations/20260923000002_rooms.sql`

```sql
create type public.room_status as enum ('lobby', 'swiping', 'voting', 'decided');

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code char(4) not null check (code ~ '^[A-Z]{4}$'),
  host_id uuid not null references auth.users on delete cascade,
  settings jsonb not null default '{}',
  status public.room_status not null default 'lobby',
  winner_tmdb_id integer,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create unique index rooms_active_code_idx on public.rooms (code) where status <> 'decided';

create table public.room_members (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.room_deck (
  room_id uuid not null references public.rooms on delete cascade,
  position integer not null,
  tmdb_id integer not null,
  reason text,
  primary key (room_id, position)
);

create table public.room_swipes (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  yes boolean not null,
  primary key (room_id, user_id, tmdb_id)
);

create table public.room_votes (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  primary key (room_id, user_id)
);

-- membership helper (security definer avoids RLS recursion on room_members)
create function private.is_room_member(p_room_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.room_members
     where room_id = p_room_id and user_id = (select auth.uid())
  );
$$;
grant execute on function private.is_room_member(uuid) to authenticated;

create function private.room_status_of(p_room_id uuid) returns public.room_status
language sql stable security definer set search_path = '' as $$
  select status from public.rooms where id = p_room_id;
$$;
grant execute on function private.room_status_of(uuid) to authenticated;

alter table public.rooms enable row level security;
create policy "rooms: members read" on public.rooms for select to authenticated
  using (host_id = (select auth.uid()) or private.is_room_member(id));
create policy "rooms: host creates" on public.rooms for insert to authenticated
  with check (host_id = (select auth.uid()));
create policy "rooms: host updates" on public.rooms for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));

alter table public.room_members enable row level security;
create policy "room_members: members read" on public.room_members for select to authenticated
  using (private.is_room_member(room_id));
create policy "room_members: leave" on public.room_members for delete to authenticated
  using (user_id = (select auth.uid()));

alter table public.room_deck enable row level security;
create policy "room_deck: members read" on public.room_deck for select to authenticated
  using (private.is_room_member(room_id));

alter table public.room_swipes enable row level security;
create policy "room_swipes: read own" on public.room_swipes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "room_swipes: insert own while swiping" on public.room_swipes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'swiping'
  );

alter table public.room_votes enable row level security;
create policy "room_votes: read own" on public.room_votes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "room_votes: insert own while voting" on public.room_votes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'voting'
  );

-- RPCs -----------------------------------------------------------------------
create function public.room_join(p_code text, p_nickname text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select id into r from public.rooms
   where code = upper(p_code) and status <> 'decided' and expires_at > now()
   order by created_at desc limit 1;
  if r is null then
    raise exception 'room not found' using errcode = 'P0002';
  end if;
  insert into public.room_members (room_id, user_id, nickname)
  values (r, (select auth.uid()), p_nickname)
  on conflict (room_id, user_id) do update set nickname = excluded.nickname;
  return r;
end $$;
grant execute on function public.room_join(text, text) to authenticated;

create function public.room_progress(p_room_id uuid)
returns table (user_id uuid, nickname text, swiped integer)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.nickname, count(s.tmdb_id)::integer
    from public.room_members m
    left join public.room_swipes s on s.room_id = m.room_id and s.user_id = m.user_id
   where m.room_id = p_room_id and private.is_room_member(p_room_id)
   group by m.user_id, m.nickname, m.joined_at
   order by m.joined_at;
$$;
grant execute on function public.room_progress(uuid) to authenticated;

create function private.check_room_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare members integer; yeses integer;
begin
  if not new.yes then return new; end if;
  select count(*) into members from public.room_members where room_id = new.room_id;
  select count(*) into yeses from public.room_swipes
   where room_id = new.room_id and tmdb_id = new.tmdb_id and yes;
  if yeses >= members then
    update public.rooms set status = 'decided', winner_tmdb_id = new.tmdb_id
     where id = new.room_id and status = 'swiping';
  end if;
  return new;
end $$;
create trigger room_swipes_match after insert on public.room_swipes
  for each row execute function private.check_room_match();

create function public.room_start_vote(p_room_id uuid)
returns table (tmdb_id integer, yes_count integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not private.is_room_member(p_room_id) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  update public.rooms set status = 'voting' where id = p_room_id and status = 'swiping';
  return query
    select d.tmdb_id, (count(s.user_id) filter (where s.yes))::integer as yes_count
      from public.room_deck d
      left join public.room_swipes s on s.room_id = d.room_id and s.tmdb_id = d.tmdb_id
     where d.room_id = p_room_id
     group by d.tmdb_id, d.position
     order by yes_count desc, d.position asc
     limit 3;
end $$;
grant execute on function public.room_start_vote(uuid) to authenticated;

create function private.decide_vote(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare w integer;
begin
  select d.tmdb_id into w
    from public.room_deck d
   where d.room_id = p_room_id
     and exists (select 1 from public.room_votes v where v.room_id = p_room_id and v.tmdb_id = d.tmdb_id)
   order by
     (select count(*) from public.room_votes v where v.room_id = p_room_id and v.tmdb_id = d.tmdb_id) desc,
     (select count(*) from public.room_swipes s where s.room_id = p_room_id and s.tmdb_id = d.tmdb_id and s.yes) desc,
     d.position asc
   limit 1;
  if w is not null then
    update public.rooms set status = 'decided', winner_tmdb_id = w
     where id = p_room_id and status = 'voting';
  end if;
end $$;

create function private.check_vote_complete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.room_votes where room_id = new.room_id)
     >= (select count(*) from public.room_members where room_id = new.room_id) then
    perform private.decide_vote(new.room_id);
  end if;
  return new;
end $$;
create trigger room_votes_complete after insert on public.room_votes
  for each row execute function private.check_vote_complete();

create function public.room_close_vote(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rooms where id = p_room_id and host_id = (select auth.uid())) then
    raise exception 'only the host can close the vote' using errcode = '42501';
  end if;
  perform private.decide_vote(p_room_id);
end $$;
grant execute on function public.room_close_vote(uuid) to authenticated;

alter publication supabase_realtime add table public.rooms, public.room_members;
```

- [ ] **Step 4: Apply it, regenerate types and run all database tests**

```bash
supabase db reset && npm run db:types && npm run test:db
```
Expected: `core-rls` passes 6 tests and `rooms` passes 7 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(db): rooms schema, private swipes, match + vote triggers, room RPCs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Cron jobs, app config, and the guest merge function

**Files:**
- Create: `supabase/migrations/20260923000003_ops.sql`, `tests/db/ops.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (regenerate)

**Interfaces:**
- Produces:
  - `public.merge_guest(p_guest uuid, p_user uuid) → void`, callable only with the service role.
  - The `private.app_config` table, with keys `app_url` and `cron_secret`.
  - Cron jobs `mb-sync` (every 6 h), `mb-outbox` (every 5 min) and `mb-room-cleanup` (hourly).

- [ ] **Step 1: Write the failing tests** in `tests/db/ops.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { admin, newGuest, newUser, sql } from "./helpers";

describe("ops", () => {
  it("schedules the three cron jobs", async () => {
    const jobs = await sql<{ jobname: string; schedule: string }>(
      "select jobname, schedule from cron.job where jobname like 'mb-%' order by jobname",
    );
    expect(jobs).toEqual([
      { jobname: "mb-outbox", schedule: "*/5 * * * *" },
      { jobname: "mb-room-cleanup", schedule: "7 * * * *" },
      { jobname: "mb-sync", schedule: "0 */6 * * *" },
    ]);
  });

  it("merge_guest is not callable by clients", async () => {
    const u = await newUser();
    const { error } = await u.client.rpc("merge_guest", { p_guest: u.id, p_user: u.id });
    expect(error).not.toBeNull();
  });

  it("merge_guest moves guest data, keeping the permanent user's row on conflict", async () => {
    const guest = await newGuest();
    const user = await newUser();
    await guest.client.from("ratings").insert([
      { user_id: guest.id, tmdb_id: 1, rating: 5 },
      { user_id: guest.id, tmdb_id: 2, rating: 1 },
    ]);
    await user.client.from("ratings").insert({ user_id: user.id, tmdb_id: 2, rating: 4 });
    await guest.client.from("watchlist").insert({ user_id: guest.id, tmdb_id: 9 });
    await guest.client.from("watches").insert({ user_id: guest.id, tmdb_id: 1, watched_at: "2026-09-20" });

    const { error } = await admin().rpc("merge_guest", { p_guest: guest.id, p_user: user.id });
    expect(error).toBeNull();

    const { data: ratings } = await admin().from("ratings").select("tmdb_id,rating").eq("user_id", user.id).order("tmdb_id");
    expect(ratings).toEqual([{ tmdb_id: 1, rating: 5 }, { tmdb_id: 2, rating: 4 }]);
    const { data: wl } = await admin().from("watchlist").select("tmdb_id").eq("user_id", user.id);
    expect(wl).toEqual([{ tmdb_id: 9 }]);
    const { data: w } = await admin().from("watches").select("tmdb_id").eq("user_id", user.id);
    expect(w).toEqual([{ tmdb_id: 1 }]);
  });
});
```

- [ ] **Step 2: Run the tests to confirm they fail**

Run: `npm run test:db -- tests/db/ops.test.ts`
Expected: FAIL, because `cron.job` doesn't exist and neither does `merge_guest`.

- [ ] **Step 3: Write the migration** `supabase/migrations/20260923000003_ops.sql`

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Settings read by cron jobs. Set per environment:
--   insert into private.app_config values ('app_url','https://…'),('cron_secret','…')
--   on conflict (key) do update set value = excluded.value;
create table private.app_config (key text primary key, value text not null);
insert into private.app_config (key, value) values
  ('app_url', 'http://host.docker.internal:3000'),
  ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex'));

create function private.call_app(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare base text; secret text;
begin
  select value into base from private.app_config where key = 'app_url';
  select value into secret from private.app_config where key = 'cron_secret';
  perform net.http_post(
    url := base || p_path,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end $$;

select cron.schedule('mb-sync', '0 */6 * * *', $$ select private.call_app('/api/integrations/cron/sync') $$);
select cron.schedule('mb-outbox', '*/5 * * * *', $$ select private.call_app('/api/integrations/cron/outbox') $$);
select cron.schedule('mb-room-cleanup', '7 * * * *', $$ delete from public.rooms where expires_at < now() $$);

-- Guest -> permanent account merge. Called only from the auth callback with the service role.
-- The permanent account wins on conflicts. The caller deletes the guest auth user afterwards
-- (which cascades any leftover guest rows).
create function public.merge_guest(p_guest uuid, p_user uuid) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.ratings (user_id, tmdb_id, rating, liked, source, updated_at)
    select p_user, tmdb_id, rating, liked, source, updated_at from public.ratings where user_id = p_guest
    on conflict (user_id, tmdb_id) do nothing;
  insert into public.watches (user_id, tmdb_id, watched_at, source, external_id)
    select p_user, tmdb_id, watched_at, source, external_id from public.watches where user_id = p_guest
    on conflict (user_id, source, external_id) do nothing;
  insert into public.watchlist (user_id, tmdb_id, added_at, source)
    select p_user, tmdb_id, added_at, source from public.watchlist where user_id = p_guest
    on conflict (user_id, tmdb_id) do nothing;
  update public.recommendations set user_id = p_user where user_id = p_guest;
  update public.rooms set host_id = p_user where host_id = p_guest;
  insert into public.room_members (room_id, user_id, nickname, joined_at)
    select room_id, p_user, nickname, joined_at from public.room_members where user_id = p_guest
    on conflict (room_id, user_id) do nothing;
  insert into public.room_swipes (room_id, user_id, tmdb_id, yes)
    select room_id, p_user, tmdb_id, yes from public.room_swipes where user_id = p_guest
    on conflict (room_id, user_id, tmdb_id) do nothing;
  insert into public.room_votes (room_id, user_id, tmdb_id)
    select room_id, p_user, tmdb_id from public.room_votes where user_id = p_guest
    on conflict (room_id, user_id) do nothing;
end $$;
revoke execute on function public.merge_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_guest(uuid, uuid) to service_role;
```

> For production (not done now; this goes in the README in Task 20): update `private.app_config` with the deployed URL and the real `CRON_SECRET`.

- [ ] **Step 4: Apply it and run all database tests**

```bash
supabase db reset && npm run db:types && npm run test:db
```
Expected: every test passes, including 3 new ones in `ops.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(db): cron jobs via pg_net, app_config, service-only merge_guest

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Environment helper, Supabase clients, and the session proxy

**Files:**
- Create: `src/lib/env.ts`, `src/lib/env.test.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`, `src/lib/supabase/admin.ts`, `src/proxy.ts`

**Interfaces:**
- Produces:
  - `env.supabaseUrl()`, `env.supabaseAnonKey()`, `env.serviceRoleKey()`, `env.tmdbKey()`, `env.tmdbBaseUrl()`, `env.omdbKey()` (returns `string | undefined`), `env.appSecret()`. Each returns a `string` and throws a `MissingEnvError` that names the missing variable.
  - `createSupabaseServer(): Promise<SupabaseClient<Database>>`, the cookie-bound client for Server Components and routes.
  - `createSupabaseBrowser(): SupabaseClient<Database>`, a singleton.
  - `createSupabaseAdmin(): SupabaseClient<Database>`, which uses the service role and is server-only.

- [ ] **Step 1: Write the failing test** in `src/lib/env.test.ts`

```ts
import { afterEach, describe, expect, it } from "vitest";
import { env, MissingEnvError } from "./env";

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("env", () => {
  it("returns set values", () => {
    process.env.TMDB_API_KEY = "abc";
    expect(env.tmdbKey()).toBe("abc");
  });
  it("throws a named error when missing", () => {
    delete process.env.TMDB_API_KEY;
    expect(() => env.tmdbKey()).toThrow(MissingEnvError);
    expect(() => env.tmdbKey()).toThrow(/TMDB_API_KEY/);
  });
  it("defaults the TMDB base url and treats OMDB as optional", () => {
    delete process.env.TMDB_BASE_URL;
    delete process.env.OMDB_API_KEY;
    expect(env.tmdbBaseUrl()).toBe("https://api.themoviedb.org/3");
    expect(env.omdbKey()).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/lib/env.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `src/lib/env.ts`**

```ts
export class MissingEnvError extends Error {
  constructor(name: string) {
    super(`Missing environment variable ${name}. See .env.example.`);
    this.name = "MissingEnvError";
  }
}

function required(name: string, value: string | undefined): string {
  if (!value) throw new MissingEnvError(name);
  return value;
}

// NEXT_PUBLIC_* values must be referenced literally so Next can inline them in client bundles.
export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  serviceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
  tmdbKey: () => required("TMDB_API_KEY", process.env.TMDB_API_KEY),
  tmdbBaseUrl: () => process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3",
  omdbKey: () => process.env.OMDB_API_KEY || undefined,
  appSecret: () => required("APP_SECRET", process.env.APP_SECRET),
};
```

- [ ] **Step 4: Run the test to confirm it passes**

Run: `npm run test -- src/lib/env.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 5: Implement the Supabase clients**

`src/lib/supabase/server.ts`:
```ts
import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { env } from "@/lib/env";

export async function createSupabaseServer() {
  const store = await cookies();
  return createServerClient<Database>(env.supabaseUrl(), env.supabaseAnonKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only; src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
```

`src/lib/supabase/browser.ts`:
```ts
"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

let client: SupabaseClient<Database> | undefined;

export function createSupabaseBrowser(): SupabaseClient<Database> {
  client ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
  return client;
}
```

`src/lib/supabase/admin.ts`:
```ts
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { env } from "@/lib/env";

let client: SupabaseClient<Database> | undefined;

/** Service-role client. Bypasses RLS — only ever use on the server. */
export function createSupabaseAdmin(): SupabaseClient<Database> {
  client ??= createClient<Database>(env.supabaseUrl(), env.serviceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
```

`src/proxy.ts` (Next 16 renamed `middleware.ts` to `proxy.ts`, and the exported function to `proxy`):
```ts
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  await supabase.auth.getUser(); // refreshes an expiring session
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icons|apple-icon|sw.js|manifest.webmanifest|favicon.ico|offline).*)"],
};
```

- [ ] **Step 6: Build and confirm the proxy is registered**

Paste the output of `npm run db:env` into `.env.local` (add the lines; don't delete the user's TMDB and OMDB keys). Also add `APP_SECRET=` followed by the output of `openssl rand -base64 32`. Then:

Run: `npm run build`
Expected: the build succeeds, and the output lists `ƒ Proxy (Middleware)`. If it's missing, check the Next 16 proxy docs at `node_modules/next/dist/docs` or nextjs.org, and fix the file name or the export.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(lib): env helper, supabase server/browser/admin clients, session proxy

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: API error shape and the route wrapper

**Files:**
- Create: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Interfaces:**
- Produces:
  - `class ApiError(code: string, message: string, status = 400)`.
  - `type ApiErrorBody = { error: { code: string; message: string } }`.
  - `route<C>(handler: (req: Request, ctx: C) => Promise<Response>): (req: Request, ctx: C) => Promise<Response>`.
  - `readApiError(res: Response): Promise<{ code: string; message: string }>`.

- [ ] **Step 1: Write the failing test** in `src/lib/errors.test.ts`

```ts
import { describe, expect, it, vi } from "vitest";
import { ApiError, readApiError, route } from "./errors";

describe("route()", () => {
  it("passes through successful responses", async () => {
    const h = route(async () => Response.json({ ok: true }));
    const res = await h(new Request("http://x"), {});
    expect(await res.json()).toEqual({ ok: true });
  });

  it("maps ApiError to its status and body", async () => {
    const h = route(async () => { throw new ApiError("room_not_found", "No room with that code", 404); });
    const res = await h(new Request("http://x"), {});
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "room_not_found", message: "No room with that code" } });
  });

  it("hides unexpected errors behind a 500", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = route(async () => { throw new Error("db exploded"); });
    const res = await h(new Request("http://x"), {});
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: "internal", message: "Something went wrong. Try again." } });
    spy.mockRestore();
  });
});

describe("readApiError()", () => {
  it("reads our error shape", async () => {
    const res = Response.json({ error: { code: "x", message: "y" } }, { status: 400 });
    expect(await readApiError(res)).toEqual({ code: "x", message: "y" });
  });
  it("falls back for non-JSON bodies", async () => {
    const res = new Response("<html>", { status: 502 });
    expect(await readApiError(res)).toEqual({ code: "http_502", message: "Something went wrong. Try again." });
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/lib/errors.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `src/lib/errors.ts`**

```ts
export type ApiErrorBody = { error: { code: string; message: string } };

const GENERIC = "Something went wrong. Try again.";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
    this.name = "ApiError";
  }
}

export function route<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) {
        return Response.json({ error: { code: e.code, message: e.message } } satisfies ApiErrorBody, { status: e.status });
      }
      console.error(e);
      return Response.json({ error: { code: "internal", message: GENERIC } } satisfies ApiErrorBody, { status: 500 });
    }
  };
}

export async function readApiError(res: Response): Promise<ApiErrorBody["error"]> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "error" in body) {
      const err = (body as ApiErrorBody).error;
      if (typeof err?.code === "string" && typeof err?.message === "string") return err;
    }
  } catch {
    // not JSON
  }
  return { code: `http_${res.status}`, message: GENERIC };
}
```

- [ ] **Step 4: Run the test to confirm it passes**

Run: `npm run test -- src/lib/errors.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/errors.ts src/lib/errors.test.ts
git commit -m "feat(lib): ApiError, route wrapper, readApiError

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: TMDB client, OMDB lookup, and fake TMDB fixtures

**Files:**
- Create: `src/lib/tmdb/types.ts`, `src/lib/tmdb/client.ts`, `src/lib/tmdb/client.test.ts`, `src/lib/tmdb/map.ts`, `src/lib/tmdb/map.test.ts`, `src/lib/omdb/index.ts`, `src/lib/omdb/index.test.ts`, `tests/fixtures/tmdb-data.ts`, `tests/fixtures/msw.ts`, `scripts/fake-tmdb.ts`
- Modify: `tests/setup/db.ts`

**Interfaces:**
- Consumes: `env` from Task 5.
- Produces:
  - `createTmdb(deps: { apiKey: string; baseUrl?: string; fetch?: typeof fetch; sleep?: (ms: number) => Promise<void> })`, returning a `Tmdb` with these methods:
    - `discover(params: Record<string, string>): Promise<TmdbPage>`
    - `details(id: number): Promise<TmdbDetails>`
    - `search(query: string): Promise<TmdbPage>`
    - `recommendations(id: number): Promise<TmdbPage>`
    - `similar(id: number): Promise<TmdbPage>`
    - `trending(): Promise<TmdbPage>`
  - `class TmdbError(status: number, path: string)`.
  - `detailsToRow(d: TmdbDetails, fetchedAt: Date): MovieRow`.
  - `type MovieRow = Database["public"]["Tables"]["movies"]["Row"]`.
  - `createOmdb(deps: { apiKey?: string; fetch?: typeof fetch })`, returning `{ rtScore(imdbId: string): Promise<string | undefined> }`.
  - Fixtures:
    - `fixtureMovies` (40 synthetic movies, IDs 1001–1040).
    - `handleTmdbRequest(url: URL): { status: number; body: unknown }`.
    - `tmdbServer`, an MSW server for `http://tmdb.test/3`.
  - `npm run fake-tmdb` serves the same fixtures on port 4010.

- [ ] **Step 1: Write the TMDB types** in `src/lib/tmdb/types.ts`

```ts
export type TmdbListItem = {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  popularity?: number;
  genre_ids?: number[];
};

export type TmdbPage = { page: number; results: TmdbListItem[]; total_pages: number };

type ProviderEntry = { provider_name: string; logo_path: string };
export type TmdbRegionProviders = { flatrate?: ProviderEntry[]; rent?: ProviderEntry[]; buy?: ProviderEntry[] };

export type TmdbDetails = TmdbListItem & {
  runtime?: number | null;
  genres: { id: number; name: string }[];
  videos?: { results: { key: string; site: string; type: string; official?: boolean }[] };
  "watch/providers"?: { results: Record<string, TmdbRegionProviders> };
  external_ids?: { imdb_id?: string | null };
  keywords?: { keywords: { id: number; name: string }[] };
  credits?: {
    cast: { name: string; order: number }[];
    crew: { name: string; job: string }[];
  };
};
```

- [ ] **Step 2: Write the failing client tests** in `src/lib/tmdb/client.test.ts`

```ts
import { describe, expect, it, vi } from "vitest";
import { createTmdb, TmdbError } from "./client";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("createTmdb", () => {
  it("adds api_key and language, and appends details sub-resources", async () => {
    const fetch = vi.fn(async () => ok({ id: 1, title: "A", genres: [] }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await tmdb.details(1);
    const url = new URL(fetch.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/3/movie/1");
    expect(url.searchParams.get("api_key")).toBe("K");
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(url.searchParams.get("append_to_response")).toBe("videos,watch/providers,external_ids,keywords,credits");
  });

  it("retries 429/5xx and network errors up to 3 times with backoff", async () => {
    const sleep = vi.fn(async () => {});
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(ok({ page: 1, results: [], total_pages: 1 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep });
    await expect(tmdb.trending()).resolves.toMatchObject({ page: 1 });
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([250, 500, 1000]);
  });

  it("does not retry 404 and throws TmdbError", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 404 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await expect(tmdb.details(9)).rejects.toBeInstanceOf(TmdbError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives up after 3 retries", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 500 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await expect(tmdb.trending()).rejects.toMatchObject({ status: 500 });
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
```

- [ ] **Step 3: Run the tests to confirm they fail**

Run: `npm run test -- src/lib/tmdb`
Expected: FAIL, because the module isn't found.

- [ ] **Step 4: Implement `src/lib/tmdb/client.ts`**

```ts
import type { TmdbDetails, TmdbPage } from "./types";

export class TmdbError extends Error {
  constructor(public status: number, public path: string) {
    super(`TMDB ${status} on ${path}`);
    this.name = "TmdbError";
  }
}

type Deps = {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const MAX_RETRIES = 3;

export function createTmdb(deps: Deps) {
  const base = deps.baseUrl ?? "https://api.themoviedb.org/3";
  const doFetch = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const qs = new URLSearchParams({ api_key: deps.apiKey, language: "en-US", ...params });
    for (let attempt = 0; ; attempt++) {
      let status = 0;
      try {
        const res = await doFetch(`${base}${path}?${qs}`);
        if (res.ok) return (await res.json()) as T;
        status = res.status;
      } catch {
        status = 0; // network error
      }
      const retryable = status === 0 || status === 429 || status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) throw new TmdbError(status, path);
      await sleep(250 * 2 ** attempt);
    }
  }

  return {
    discover: (params: Record<string, string>) =>
      get<TmdbPage>("/discover/movie", { include_adult: "false", ...params }),
    details: (id: number) =>
      get<TmdbDetails>(`/movie/${id}`, { append_to_response: "videos,watch/providers,external_ids,keywords,credits" }),
    search: (query: string) => get<TmdbPage>("/search/movie", { query, include_adult: "false" }),
    recommendations: (id: number) => get<TmdbPage>(`/movie/${id}/recommendations`),
    similar: (id: number) => get<TmdbPage>(`/movie/${id}/similar`),
    trending: () => get<TmdbPage>("/trending/movie/week"),
  };
}

export type Tmdb = ReturnType<typeof createTmdb>;
```

- [ ] **Step 5: Run the tests to confirm they pass**

Run: `npm run test -- src/lib/tmdb/client.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 6: Write the failing mapping test** in `src/lib/tmdb/map.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { detailsToRow } from "./map";
import type { TmdbDetails } from "./types";

const details: TmdbDetails = {
  id: 329865, title: "Arrival", release_date: "2016-11-10", runtime: 116, overview: "Linguist.",
  poster_path: "/p.jpg", backdrop_path: "/b.jpg",
  genres: [{ id: 18, name: "Drama" }, { id: 878, name: "Science Fiction" }],
  videos: { results: [
    { key: "teaser", site: "YouTube", type: "Teaser" },
    { key: "tr1", site: "YouTube", type: "Trailer", official: true },
  ] },
  "watch/providers": { results: {
    US: { flatrate: [{ provider_name: "Paramount+", logo_path: "/pp.png" }], rent: [{ provider_name: "Apple TV", logo_path: "/a.png" }] },
    GB: { buy: [{ provider_name: "Sky", logo_path: "/s.png" }] },
  } },
  external_ids: { imdb_id: "tt2543164" },
  keywords: { keywords: [{ id: 1, name: "linguistics" }, { id: 2, name: "first contact" }] },
  credits: {
    cast: [{ name: "Amy Adams", order: 0 }, { name: "Jeremy Renner", order: 1 }],
    crew: [{ name: "Denis Villeneuve", job: "Director" }, { name: "Eric Heisserer", job: "Screenplay" }],
  },
};

describe("detailsToRow", () => {
  it("maps every column", () => {
    const at = new Date("2026-09-23T00:00:00Z");
    expect(detailsToRow(details, at)).toEqual({
      tmdb_id: 329865, imdb_id: "tt2543164", title: "Arrival", year: 2016, runtime: 116, overview: "Linguist.",
      genres: ["Drama", "Science Fiction"], keywords: ["linguistics", "first contact"],
      directors: ["Denis Villeneuve"], top_cast: ["Amy Adams", "Jeremy Renner"],
      poster_path: "/p.jpg", backdrop_path: "/b.jpg", trailer_key: "tr1", rt_score: null,
      providers: {
        US: [
          { name: "Paramount+", logoPath: "/pp.png", type: "stream" },
          { name: "Apple TV", logoPath: "/a.png", type: "rent" },
        ],
        GB: [{ name: "Sky", logoPath: "/s.png", type: "buy" }],
      },
      details_fetched_at: at.toISOString(), providers_fetched_at: at.toISOString(),
    });
  });

  it("tolerates missing sub-resources", () => {
    const row = detailsToRow({ id: 1, title: "Bare", genres: [] }, new Date(0));
    expect(row).toMatchObject({ year: null, runtime: null, trailer_key: null, keywords: [], providers: {} });
  });
});
```

- [ ] **Step 7: Implement `src/lib/tmdb/map.ts`**

```ts
import type { Database } from "@/lib/supabase/database.types";
import type { WatchProvider } from "@/lib/contracts/movies";
import type { TmdbDetails, TmdbRegionProviders } from "./types";

export type MovieRow = Database["public"]["Tables"]["movies"]["Row"];

function regionProviders(p: TmdbRegionProviders): WatchProvider[] {
  const map = (list: TmdbRegionProviders["flatrate"], type: WatchProvider["type"]) =>
    (list ?? []).map((x) => ({ name: x.provider_name, logoPath: x.logo_path, type }));
  return [...map(p.flatrate, "stream"), ...map(p.rent, "rent"), ...map(p.buy, "buy")];
}

export function detailsToRow(d: TmdbDetails, fetchedAt: Date): MovieRow {
  const iso = fetchedAt.toISOString();
  const providers: Record<string, WatchProvider[]> = {};
  for (const [region, p] of Object.entries(d["watch/providers"]?.results ?? {})) {
    providers[region] = regionProviders(p);
  }
  const videos = d.videos?.results ?? [];
  const trailer =
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.official) ??
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer");
  return {
    tmdb_id: d.id,
    imdb_id: d.external_ids?.imdb_id ?? null,
    title: d.title,
    year: d.release_date ? Number(d.release_date.slice(0, 4)) : null,
    runtime: d.runtime || null,
    overview: d.overview || null,
    genres: d.genres.map((g) => g.name),
    keywords: (d.keywords?.keywords ?? []).slice(0, 20).map((k) => k.name),
    directors: (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name),
    top_cast: [...(d.credits?.cast ?? [])].sort((a, b) => a.order - b.order).slice(0, 8).map((c) => c.name),
    poster_path: d.poster_path ?? null,
    backdrop_path: d.backdrop_path ?? null,
    trailer_key: trailer?.key ?? null,
    rt_score: null,
    providers,
    details_fetched_at: iso,
    providers_fetched_at: iso,
  };
}
```

`map.ts` imports `WatchProvider` from `@/lib/contracts/movies`. Create that file now with only this type; Task 9 fills in the rest:

```ts
// src/lib/contracts/movies.ts
export type WatchProvider = { name: string; logoPath: string; type: "stream" | "rent" | "buy" };
```

Run: `npm run test -- src/lib/tmdb`
Expected: PASS, 6 tests.

- [ ] **Step 8: Write the OMDB test and implementation**

`src/lib/omdb/index.test.ts`:
```ts
import { describe, expect, it, vi } from "vitest";
import { createOmdb } from "./index";

describe("createOmdb", () => {
  it("returns the Rotten Tomatoes value", async () => {
    const fetch = vi.fn(async () => Response.json({ Response: "True", Ratings: [{ Source: "Rotten Tomatoes", Value: "94%" }] }));
    expect(await createOmdb({ apiKey: "k", fetch }).rtScore("tt1")).toBe("94%");
  });
  it("is a no-op without a key", async () => {
    const fetch = vi.fn();
    expect(await createOmdb({ fetch }).rtScore("tt1")).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("never throws", async () => {
    const fetch = vi.fn(async () => { throw new Error("down"); });
    expect(await createOmdb({ apiKey: "k", fetch }).rtScore("tt1")).toBeUndefined();
  });
});
```

`src/lib/omdb/index.ts`:
```ts
type Deps = { apiKey?: string; fetch?: typeof fetch };
type OmdbBody = { Response?: string; Ratings?: { Source: string; Value: string }[] };

export function createOmdb(deps: Deps) {
  const doFetch = deps.fetch ?? fetch;
  return {
    async rtScore(imdbId: string): Promise<string | undefined> {
      if (!deps.apiKey) return undefined;
      try {
        const res = await doFetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${deps.apiKey}`);
        if (!res.ok) return undefined;
        const body = (await res.json()) as OmdbBody;
        if (body.Response !== "True") return undefined;
        return body.Ratings?.find((r) => r.Source === "Rotten Tomatoes")?.Value;
      } catch {
        return undefined;
      }
    },
  };
}

export type Omdb = ReturnType<typeof createOmdb>;
```

Run: `npm run test -- src/lib/omdb`
Expected: PASS, 3 tests.

- [ ] **Step 9: Write the fake TMDB fixtures** in `tests/fixtures/tmdb-data.ts`

```ts
import type { TmdbDetails, TmdbListItem, TmdbPage } from "@/lib/tmdb/types";

const GENRES: [number, string][] = [
  [35, "Comedy"], [18, "Drama"], [28, "Action"], [53, "Thriller"],
  [878, "Science Fiction"], [10749, "Romance"], [16, "Animation"], [27, "Horror"],
];

export const fixtureMovies: TmdbDetails[] = Array.from({ length: 40 }, (_, i) => {
  const id = 1001 + i;
  const g1 = GENRES[i % GENRES.length];
  const g2 = GENRES[(i + 3) % GENRES.length];
  return {
    id,
    title: `Fixture Film ${i + 1}`,
    release_date: `${1975 + ((i * 7) % 50)}-06-15`,
    runtime: 85 + ((i * 9) % 70),
    overview: `Synthetic overview for fixture film ${i + 1}.`,
    poster_path: null,
    backdrop_path: null,
    vote_average: 5 + (i % 5),
    popularity: 100 - i,
    genre_ids: [g1[0], g2[0]],
    genres: [{ id: g1[0], name: g1[1] }, { id: g2[0], name: g2[1] }],
    videos: { results: [{ key: `yt${id}`, site: "YouTube", type: "Trailer", official: true }] },
    "watch/providers": {
      results: i % 2 === 0 ? { US: { flatrate: [{ provider_name: "Fixflix", logo_path: "/fx.png" }] } } : {},
    },
    external_ids: { imdb_id: `tt${9000000 + id}` },
    keywords: { keywords: [{ id: i, name: `theme-${i % 6}` }] },
    credits: { cast: [{ name: `Actor ${i % 10}`, order: 0 }], crew: [{ name: `Director ${i % 7}`, job: "Director" }] },
  };
});

const byId = new Map(fixtureMovies.map((m) => [m.id, m]));
const toItem = ({ id, title, release_date, poster_path, backdrop_path, overview, vote_average, popularity, genre_ids }: TmdbDetails): TmdbListItem =>
  ({ id, title, release_date, poster_path, backdrop_path, overview, vote_average, popularity, genre_ids });

function page(items: TmdbDetails[], pageNo: number): TmdbPage {
  const size = 20;
  return {
    page: pageNo,
    results: items.slice((pageNo - 1) * size, pageNo * size).map(toItem),
    total_pages: Math.max(1, Math.ceil(items.length / size)),
  };
}

function discover(q: URLSearchParams): TmdbDetails[] {
  let items = fixtureMovies;
  const genres = q.get("with_genres");
  if (genres) {
    const any = genres.includes("|");
    const ids = genres.split(/[|,]/).map(Number);
    items = items.filter((m) => (any ? ids.some((g) => m.genre_ids!.includes(g)) : ids.every((g) => m.genre_ids!.includes(g))));
  }
  const lte = q.get("with_runtime.lte");
  const gte = q.get("with_runtime.gte");
  if (lte) items = items.filter((m) => (m.runtime ?? 0) <= Number(lte));
  if (gte) items = items.filter((m) => (m.runtime ?? 0) >= Number(gte));
  const from = q.get("primary_release_date.gte");
  const to = q.get("primary_release_date.lte");
  if (from) items = items.filter((m) => m.release_date! >= from);
  if (to) items = items.filter((m) => m.release_date! <= to);
  return items;
}

/** Pure request handler shared by MSW (tests) and scripts/fake-tmdb.ts (e2e). */
export function handleTmdbRequest(url: URL): { status: number; body: unknown } {
  const path = url.pathname.replace(/^\/3/, "");
  const q = url.searchParams;
  const pageNo = Number(q.get("page") ?? "1");
  let m: RegExpMatchArray | null;
  if (path === "/discover/movie") return { status: 200, body: page(discover(q), pageNo) };
  if (path === "/trending/movie/week") return { status: 200, body: page(fixtureMovies, pageNo) };
  if (path === "/search/movie") {
    const term = (q.get("query") ?? "").toLowerCase();
    return { status: 200, body: page(fixtureMovies.filter((f) => f.title.toLowerCase().includes(term)), 1) };
  }
  if ((m = path.match(/^\/movie\/(\d+)\/(recommendations|similar)$/))) {
    const start = fixtureMovies.findIndex((f) => f.id === Number(m![1]));
    if (start < 0) return { status: 404, body: { status_message: "not found" } };
    const related = [...fixtureMovies.slice(start + 1), ...fixtureMovies.slice(0, start)].slice(0, 10);
    return { status: 200, body: page(related, 1) };
  }
  if ((m = path.match(/^\/movie\/(\d+)$/))) {
    const found = byId.get(Number(m[1]));
    return found ? { status: 200, body: found } : { status: 404, body: { status_message: "not found" } };
  }
  return { status: 404, body: { status_message: `no fixture for ${path}` } };
}
```

`tests/fixtures/msw.ts`:
```ts
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { handleTmdbRequest } from "./tmdb-data";

export const TMDB_TEST_BASE = "http://tmdb.test/3";

export const tmdbServer = setupServer(
  http.get(`${TMDB_TEST_BASE}/*`, ({ request }) => {
    const { status, body } = handleTmdbRequest(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  }),
);
```

`scripts/fake-tmdb.ts`:
```ts
import { createServer } from "node:http";
import { handleTmdbRequest } from "../tests/fixtures/tmdb-data";

const port = Number(process.env.FAKE_TMDB_PORT ?? 4010);
createServer((req, res) => {
  const { status, body } = handleTmdbRequest(new URL(req.url ?? "/", `http://localhost:${port}`));
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}).listen(port, () => console.log(`fake TMDB on http://localhost:${port}/3`));
```

`scripts/fake-tmdb.ts` imports `@/lib/tmdb/types` indirectly, through `tmdb-data.ts`. `tsx` reads `tsconfig.json` paths, so the alias works. Check it:

Run: `npx tsx scripts/fake-tmdb.ts & sleep 1; curl -s "http://localhost:4010/3/movie/1001" | head -c 80; kill %1`
Expected: JSON that begins `{"id":1001,"title":"Fixture Film 1"`.

- [ ] **Step 10: Turn on MSW for the database test project**

Replace `tests/setup/db.ts` with:
```ts
import { afterAll, afterEach, beforeAll } from "vitest";
import { tmdbServer, TMDB_TEST_BASE } from "../fixtures/msw";

process.env.TMDB_API_KEY = "test";
process.env.TMDB_BASE_URL = TMDB_TEST_BASE;
delete process.env.OMDB_API_KEY;
delete process.env.ANTHROPIC_API_KEY; // recommender must fall back in contract tests

beforeAll(() => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("db-global setup did not run");
  tmdbServer.listen({ onUnhandledRequest: "bypass" }); // Supabase traffic passes through
});
afterEach(() => tmdbServer.resetHandlers());
afterAll(() => tmdbServer.close());
```

Run: `npm run test && npm run test:db`
Expected: both pass.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat(lib): TMDB client with retries, details->row mapping, OMDB, TMDB fixtures + fake server

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Movie service (cache first, TTLs, stale fallback)

**Files:**
- Create: `src/lib/movies/service.ts`, `src/lib/movies/service.test.ts`, `src/lib/movies/repo.ts`, `src/lib/movies/index.ts`

**Interfaces:**
- Consumes: `Tmdb` and `detailsToRow` from Task 7, `MovieRow` and `Omdb` from Task 7, and `createSupabaseAdmin` from Task 5.
- Produces:
  - `interface MovieRepo { getMany(ids: number[]): Promise<MovieRow[]>; upsert(rows: MovieRow[]): Promise<void> }`.
  - `createMovieService(deps: { repo: MovieRepo; tmdb: Pick<Tmdb, "details">; omdb: Omdb; now?: () => Date })`, returning a `MovieService`:
    - `getMovie(id: number, region: string): Promise<Movie | null>`
    - `getMovies(ids: number[], region: string): Promise<Movie[]>`
  - `getMovies` keeps the input order, removes duplicates, and leaves out IDs that can't be resolved.
  - `rowToMovie(row: MovieRow, region: string): Movie`.
  - `movieService()`, a memoised production instance.
  - TTLs: details 30 days, providers 3 days.

This task needs the `Movie` type. Add it to `src/lib/contracts/movies.ts` now, exactly as §6 of the spec defines it. Task 9 adds the other contract files.

```ts
// src/lib/contracts/movies.ts
export type WatchProvider = { name: string; logoPath: string; type: "stream" | "rent" | "buy" };

export type Movie = {
  tmdbId: number;
  imdbId?: string;
  title: string;
  year?: number;
  runtime?: number;
  overview?: string;
  genres: string[];
  keywords: string[];
  directors: string[];
  topCast: string[];
  posterPath?: string;
  backdropPath?: string;
  trailerKey?: string;
  rtScore?: string;
  /** Already filtered to the requested region. */
  providers: WatchProvider[];
};

export type MovieService = {
  getMovie(id: number, region: string): Promise<Movie | null>;
  getMovies(ids: number[], region: string): Promise<Movie[]>;
};
```

- [ ] **Step 1: Write the failing tests** in `src/lib/movies/service.test.ts`

```ts
import { describe, expect, it, vi } from "vitest";
import { createMovieService, type MovieRepo } from "./service";
import { detailsToRow, type MovieRow } from "@/lib/tmdb/map";
import { fixtureMovies } from "../../../tests/fixtures/tmdb-data";

const NOW = new Date("2026-09-23T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

function memRepo(seed: MovieRow[] = []): MovieRepo & { rows: Map<number, MovieRow> } {
  const rows = new Map(seed.map((r) => [r.tmdb_id, r]));
  return {
    rows,
    getMany: async (ids) => ids.flatMap((id) => (rows.has(id) ? [rows.get(id)!] : [])),
    upsert: async (list) => list.forEach((r) => rows.set(r.tmdb_id, r)),
  };
}
const fix = (id: number) => fixtureMovies.find((m) => m.id === id)!;
const fakeTmdb = () => ({ details: vi.fn(async (id: number) => fix(id)) });
const omdb = { rtScore: vi.fn(async () => "88%") };

describe("movie service", () => {
  it("fetches, caches, and maps missing movies (with RT score)", async () => {
    const repo = memRepo();
    const tmdb = fakeTmdb();
    const svc = createMovieService({ repo, tmdb, omdb, now: () => NOW });
    const [m] = await svc.getMovies([1002], "US");
    expect(m).toMatchObject({ tmdbId: 1002, title: "Fixture Film 2", rtScore: "88%", genres: expect.any(Array) });
    expect(repo.rows.get(1002)?.rt_score).toBe("88%");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
  });

  it("serves fresh cache without calling TMDB", async () => {
    const repo = memRepo([detailsToRow(fix(1001), daysAgo(1))]);
    const tmdb = fakeTmdb();
    const svc = createMovieService({ repo, tmdb, omdb, now: () => NOW });
    await svc.getMovies([1001], "US");
    expect(tmdb.details).not.toHaveBeenCalled();
  });

  it("refreshes when providers are older than 3 days but keeps the RT score without re-calling OMDB", async () => {
    const row = { ...detailsToRow(fix(1001), daysAgo(1)), rt_score: "70%", providers_fetched_at: daysAgo(4).toISOString() };
    const repo = memRepo([row]);
    const tmdb = fakeTmdb();
    const localOmdb = { rtScore: vi.fn(async () => "99%") };
    const svc = createMovieService({ repo, tmdb, omdb: localOmdb, now: () => NOW });
    const [m] = await svc.getMovies([1001], "US");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
    expect(localOmdb.rtScore).not.toHaveBeenCalled();
    expect(m.rtScore).toBe("70%");
  });

  it("refreshes details older than 30 days", async () => {
    const repo = memRepo([detailsToRow(fix(1001), daysAgo(31))]);
    const tmdb = fakeTmdb();
    await createMovieService({ repo, tmdb, omdb, now: () => NOW }).getMovies([1001], "US");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
  });

  it("serves stale cache when TMDB fails, and skips ids it cannot resolve", async () => {
    const repo = memRepo([detailsToRow(fix(1001), daysAgo(90))]);
    const tmdb = { details: vi.fn(async () => { throw new Error("down"); }) };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = await createMovieService({ repo, tmdb, omdb, now: () => NOW }).getMovies([1001, 1005], "US");
    expect(out.map((m) => m.tmdbId)).toEqual([1001]);
    warn.mockRestore();
  });

  it("preserves input order, de-duplicates, and filters providers by region", async () => {
    const svc = createMovieService({ repo: memRepo(), tmdb: fakeTmdb(), omdb, now: () => NOW });
    const out = await svc.getMovies([1003, 1001, 1003], "US");
    expect(out.map((m) => m.tmdbId)).toEqual([1003, 1001]);
    expect(out[1].providers).toEqual([{ name: "Fixflix", logoPath: "/fx.png", type: "stream" }]);
    expect((await svc.getMovies([1001], "GB"))[0].providers).toEqual([]);
  });

  it("getMovie returns null for unknown ids", async () => {
    const tmdb = { details: vi.fn(async () => { throw new Error("404"); }) };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createMovieService({ repo: memRepo(), tmdb, omdb, now: () => NOW }).getMovie(5, "US")).toBeNull();
    warn.mockRestore();
  });
});
```

- [ ] **Step 2: Run the tests to confirm they fail**

Run: `npm run test -- src/lib/movies`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `src/lib/movies/service.ts`**

```ts
import type { Json } from "@/lib/supabase/database.types";
import type { Movie, MovieService, WatchProvider } from "@/lib/contracts/movies";
import type { Tmdb } from "@/lib/tmdb/client";
import type { Omdb } from "@/lib/omdb";
import { detailsToRow, type MovieRow } from "@/lib/tmdb/map";

export interface MovieRepo {
  getMany(ids: number[]): Promise<MovieRow[]>;
  upsert(rows: MovieRow[]): Promise<void>;
}

const DAY = 86_400_000;
export const DETAILS_TTL = 30 * DAY;
export const PROVIDERS_TTL = 3 * DAY;

const stringList = (j: Json | null): string[] =>
  Array.isArray(j) ? j.filter((x): x is string => typeof x === "string") : [];

export function rowToMovie(row: MovieRow, region: string): Movie {
  const providers = (row.providers as Record<string, WatchProvider[]> | null)?.[region] ?? [];
  return {
    tmdbId: row.tmdb_id,
    imdbId: row.imdb_id ?? undefined,
    title: row.title,
    year: row.year ?? undefined,
    runtime: row.runtime ?? undefined,
    overview: row.overview ?? undefined,
    genres: stringList(row.genres),
    keywords: stringList(row.keywords),
    directors: stringList(row.directors),
    topCast: stringList(row.top_cast),
    posterPath: row.poster_path ?? undefined,
    backdropPath: row.backdrop_path ?? undefined,
    trailerKey: row.trailer_key ?? undefined,
    rtScore: row.rt_score ?? undefined,
    providers,
  };
}

type Deps = { repo: MovieRepo; tmdb: Pick<Tmdb, "details">; omdb: Omdb; now?: () => Date };

export function createMovieService({ repo, tmdb, omdb, now = () => new Date() }: Deps): MovieService {
  const age = (iso: string | null, t: number) => (iso ? t - Date.parse(iso) : Infinity);

  async function getMovies(ids: number[], region: string): Promise<Movie[]> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return [];
    const cached = new Map((await repo.getMany(unique)).map((r) => [r.tmdb_id, r]));
    const t = now().getTime();

    const toRefresh = unique.filter((id) => {
      const r = cached.get(id);
      return !r || age(r.details_fetched_at, t) > DETAILS_TTL || age(r.providers_fetched_at, t) > PROVIDERS_TTL;
    });

    const refreshed = await Promise.all(
      toRefresh.map(async (id): Promise<MovieRow | null> => {
        try {
          const prev = cached.get(id);
          const row = detailsToRow(await tmdb.details(id), now());
          const detailsFresh = prev && age(prev.details_fetched_at, t) <= DETAILS_TTL;
          if (detailsFresh) {
            row.rt_score = prev.rt_score;
            row.details_fetched_at = prev.details_fetched_at;
          } else if (row.imdb_id) {
            row.rt_score = (await omdb.rtScore(row.imdb_id)) ?? prev?.rt_score ?? null;
          }
          return row;
        } catch (e) {
          console.warn(`movies: refresh failed for ${id}; using cache if present`, e);
          return null;
        }
      }),
    );

    const good = refreshed.filter((r): r is MovieRow => r !== null);
    if (good.length > 0) {
      await repo.upsert(good);
      good.forEach((r) => cached.set(r.tmdb_id, r));
    }
    return unique.flatMap((id) => {
      const r = cached.get(id);
      return r ? [rowToMovie(r, region)] : [];
    });
  }

  return {
    getMovies,
    getMovie: async (id, region) => (await getMovies([id], region))[0] ?? null,
  };
}
```

- [ ] **Step 4: Run the tests to confirm they pass**

Run: `npm run test -- src/lib/movies`
Expected: PASS, 7 tests.

- [ ] **Step 5: Add the Supabase repo and the production instance**

`src/lib/movies/repo.ts`:
```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MovieRepo } from "./service";

export function supabaseMovieRepo(db: SupabaseClient<Database>): MovieRepo {
  return {
    async getMany(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await db.from("movies").select("*").in("tmdb_id", ids);
      if (error) throw error;
      return data;
    },
    async upsert(rows) {
      const { error } = await db.from("movies").upsert(rows);
      if (error) throw error;
    },
  };
}
```

`src/lib/movies/index.ts`:
```ts
import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createTmdb, type Tmdb } from "@/lib/tmdb/client";
import { createOmdb } from "@/lib/omdb";
import { env } from "@/lib/env";
import { supabaseMovieRepo } from "./repo";
import { createMovieService } from "./service";
import type { MovieService } from "@/lib/contracts/movies";

export { createMovieService, rowToMovie, type MovieRepo } from "./service";

let tmdbInstance: Tmdb | undefined;
let serviceInstance: MovieService | undefined;

export function tmdb(): Tmdb {
  tmdbInstance ??= createTmdb({ apiKey: env.tmdbKey(), baseUrl: env.tmdbBaseUrl() });
  return tmdbInstance;
}

export function movieService(): MovieService {
  serviceInstance ??= createMovieService({
    repo: supabaseMovieRepo(createSupabaseAdmin()),
    tmdb: tmdb(),
    omdb: createOmdb({ apiKey: env.omdbKey() }),
  });
  return serviceInstance;
}
```

Run: `npm run typecheck`
Expected: exits with code 0.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(lib): cache-first movie service with TTLs and stale fallback

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Contracts (types, rating conversion, event-to-outbox mapping)

**Files:**
- Modify: `src/lib/contracts/movies.ts` (already complete from Task 8)
- Create: `src/lib/contracts/taste.ts`, `src/lib/contracts/recommend.ts`, `src/lib/contracts/sync.ts`, `src/lib/contracts/events.ts`, `src/lib/contracts/ratings.ts`, `src/lib/contracts/ratings.test.ts`, `src/lib/contracts/events.test.ts`, `src/lib/contracts/index.ts`

**Interfaces:**
- Produces everything in spec §6, plus the following:
  - `SyncSource = "app" | "trakt" | "simkl" | "letterboxd"`
  - `SyncProviderId = "trakt" | "simkl"`
  - `OutboxAction`
  - `TokenSet { accessToken; refreshToken; expiresAt: Date }`
  - `SyncContext { userId; tokens: TokenSet; region }`
  - `OutboxItem { id; userId; provider: SyncProviderId; action: OutboxAction; payload: OutboxPayload; attempts }`
  - `OutboxPayload { tmdbId; rating?; liked?; watchedAt? }`
  - `UnmatchedItem { title; year?; source: SyncSource; reason }`
  - `ImportResult`
  - `class RetryableError`, `class FatalError`
  - Rating helpers:
    - `toTenPoint(r: number): number`
    - `fromTenPoint(n: number): number`
    - `isValidRating(r: number): boolean`
  - `outboxRowsFor(e: LibraryEvent, source: SyncSource, activeProviders: SyncProviderId[]): OutboxInsert[]`, where `OutboxInsert = { user_id; provider; action; payload }`.

- [ ] **Step 1: Write the failing tests**

`src/lib/contracts/ratings.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { fromTenPoint, isValidRating, toTenPoint } from "./ratings";

describe("rating conversion", () => {
  it.each([[0.5, 1], [1, 2], [2.5, 5], [3.5, 7], [5, 10]])("toTenPoint(%s) = %s", (r, n) => {
    expect(toTenPoint(r)).toBe(n);
  });
  it.each([[1, 0.5], [7, 3.5], [10, 5], [0, 0.5], [11, 5]])("fromTenPoint(%s) = %s", (n, r) => {
    expect(fromTenPoint(n)).toBe(r);
  });
  it("validates half steps within 0.5..5", () => {
    expect([0.5, 3, 4.5, 5].every(isValidRating)).toBe(true);
    expect([0, 0.25, 5.5, Number.NaN].some(isValidRating)).toBe(false);
  });
});
```

`src/lib/contracts/events.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { outboxRowsFor } from "./events";

describe("outboxRowsFor", () => {
  const e = { type: "rating_set", userId: "u1", tmdbId: 603, rating: 4.5, liked: true } as const;

  it("queues one row per active provider", () => {
    expect(outboxRowsFor(e, "app", ["trakt", "simkl"])).toEqual([
      { user_id: "u1", provider: "trakt", action: "rating_set", payload: { tmdbId: 603, rating: 4.5, liked: true } },
      { user_id: "u1", provider: "simkl", action: "rating_set", payload: { tmdbId: 603, rating: 4.5, liked: true } },
    ]);
  });

  it("never echoes an event back to the provider it came from", () => {
    expect(outboxRowsFor(e, "trakt", ["trakt", "simkl"]).map((r) => r.provider)).toEqual(["simkl"]);
  });

  it("maps watched and watchlist payloads", () => {
    expect(outboxRowsFor({ type: "watched", userId: "u", tmdbId: 1, watchedAt: "2026-09-01" }, "app", ["simkl"])[0].payload)
      .toEqual({ tmdbId: 1, watchedAt: "2026-09-01" });
    expect(outboxRowsFor({ type: "watchlist_remove", userId: "u", tmdbId: 2 }, "letterboxd", ["trakt"])[0])
      .toMatchObject({ action: "watchlist_remove", payload: { tmdbId: 2 } });
  });
});
```

- [ ] **Step 2: Run the tests to confirm they fail**

Run: `npm run test -- src/lib/contracts`
Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Write the contract files**

`src/lib/contracts/taste.ts`:
```ts
export type Weighted = { name: string; weight: number }; // weight in -1..1

export type TasteProfile = {
  userId: string;
  ratedCount: number;
  topGenres: Weighted[];
  topKeywords: Weighted[];
  topPeople: Weighted[];
  /** tmdbIds rated >= 4.5 or liked, most recent first, max 25 */
  loved: number[];
  /** tmdbIds rated <= 2, most recent first, max 25 */
  disliked: number[];
  /** every film watched, from any source (rated films count as watched) */
  watched: Set<number>;
};

export type GetTasteProfile = (userId: string) => Promise<TasteProfile>;
```

`src/lib/contracts/recommend.ts`:
```ts
import type { Movie } from "./movies";

export type Mood = "chill" | "intense" | "funny" | "emotional" | "surprise";
export const MOODS: readonly Mood[] = ["chill", "intense", "funny", "emotional", "surprise"];

export type RecommendRequest = {
  /** 1 for solo, N for a room */
  userIds: string[];
  /** at least one of mood / vibeText is required */
  mood?: Mood;
  vibeText?: string;
  /** short = ≤105 min, long = ≥120 min */
  runtime?: "short" | "long";
  /** decade start year, e.g. 1990 */
  decade?: number;
  seedTmdbId?: number;
  streamableOnly?: boolean;
  region: string;
  excludeIds?: number[];
  count: number;
};

export type Recommendation = { movie: Movie; reason: string; source: "llm" | "fallback" };

export type Recommend = (req: RecommendRequest) => Promise<Recommendation[]>;
```

`src/lib/contracts/sync.ts`:
```ts
export type SyncSource = "app" | "trakt" | "simkl" | "letterboxd";
export type SyncProviderId = "trakt" | "simkl";
export type OutboxAction = "rating_set" | "rating_removed" | "watched" | "watchlist_add" | "watchlist_remove";

export type TokenSet = { accessToken: string; refreshToken: string; expiresAt: Date };
export type SyncContext = { userId: string; tokens: TokenSet; region: string };

export type OutboxPayload = { tmdbId: number; rating?: number; liked?: boolean; watchedAt?: string };
export type OutboxItem = {
  id: string;
  userId: string;
  provider: SyncProviderId;
  action: OutboxAction;
  payload: OutboxPayload;
  attempts: number;
};

export type UnmatchedItem = { title: string; year?: number; source: SyncSource; reason: string };
export type ImportResult = { ratings: number; watches: number; watchlist: number; unmatched: UnmatchedItem[] };

/** Push failed but may succeed later (network, 429, 5xx). */
export class RetryableError extends Error {
  constructor(message: string) { super(message); this.name = "RetryableError"; }
}
/** Push can never succeed (400, item unknown to provider). */
export class FatalError extends Error {
  constructor(message: string) { super(message); this.name = "FatalError"; }
}

export interface SyncProvider {
  id: SyncProviderId;
  authorizeUrl(state: string): string;
  exchangeCode(code: string): Promise<TokenSet>;
  refresh(tokens: TokenSet): Promise<TokenSet>;
  importAll(ctx: SyncContext, since?: Date): Promise<ImportResult>;
  /** throws RetryableError or FatalError */
  push(ctx: SyncContext, item: OutboxItem): Promise<void>;
}
```

`src/lib/contracts/ratings.ts`:
```ts
/** App ratings are 0.5..5 in half steps; Trakt/Simkl use integers 1..10. */
export const isValidRating = (r: number) => Number.isFinite(r) && r >= 0.5 && r <= 5 && Number.isInteger(r * 2);
export const toTenPoint = (r: number) => Math.min(10, Math.max(1, Math.round(r * 2)));
export const fromTenPoint = (n: number) => Math.min(5, Math.max(0.5, Math.round(n) / 2));
```

`src/lib/contracts/events.ts`:
```ts
import type { OutboxAction, OutboxPayload, SyncProviderId, SyncSource } from "./sync";

export type LibraryEvent =
  | { type: "rating_set"; userId: string; tmdbId: number; rating: number; liked: boolean }
  | { type: "rating_removed"; userId: string; tmdbId: number }
  | { type: "watched"; userId: string; tmdbId: number; watchedAt: string }
  | { type: "watchlist_add" | "watchlist_remove"; userId: string; tmdbId: number };

export type EmitLibraryEvent = (e: LibraryEvent, source: SyncSource) => Promise<void>;

export type OutboxInsert = { user_id: string; provider: SyncProviderId; action: OutboxAction; payload: OutboxPayload };

function payloadOf(e: LibraryEvent): OutboxPayload {
  switch (e.type) {
    case "rating_set": return { tmdbId: e.tmdbId, rating: e.rating, liked: e.liked };
    case "watched": return { tmdbId: e.tmdbId, watchedAt: e.watchedAt };
    default: return { tmdbId: e.tmdbId };
  }
}

/** One outbox row per active provider, never echoing back to the event's source. */
export function outboxRowsFor(e: LibraryEvent, source: SyncSource, activeProviders: SyncProviderId[]): OutboxInsert[] {
  return activeProviders
    .filter((p) => p !== source)
    .map((provider) => ({ user_id: e.userId, provider, action: e.type, payload: payloadOf(e) }));
}
```

`src/lib/contracts/index.ts`:
```ts
export * from "./movies";
export * from "./taste";
export * from "./recommend";
export * from "./sync";
export * from "./events";
export * from "./ratings";
```

- [ ] **Step 4: Run the tests and the typecheck**

Run: `npm run test -- src/lib/contracts && npm run typecheck`
Expected: PASS, 13 tests, and typecheck exits with code 0.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(contracts): frozen shared types, rating conversion, outbox mapping

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Reference implementations, registry, and contract tests

**Files:**
- Create: `src/lib/contracts/reference/taste.ts`, `src/lib/contracts/reference/taste.test.ts`, `src/lib/contracts/reference/recommend.ts`, `src/lib/contracts/reference/recommend.test.ts`, `src/lib/contracts/reference/emit.ts`, `src/lib/contracts/registry.ts`, `tests/contracts/taste.contract.test.ts`, `tests/contracts/recommend.contract.test.ts`, `tests/contracts/emit.contract.test.ts`

**Interfaces:**
- Consumes:
  - `MovieService` from Task 8.
  - `Tmdb` from Task 7.
  - The contract types from Task 9.
  - `createSupabaseAdmin` from Task 5.
  - `ApiError` from Task 6.
- Produces:
  - `computeBasicTasteProfile(userId: string, rated: RatedFilm[], watchedIds: number[]): TasteProfile`.
  - `createBasicTaste(deps: { db: SupabaseClient<Database>; movies: MovieService }): GetTasteProfile`.
  - `createFallbackRecommend(deps: { tmdb: Pick<Tmdb, "discover" | "recommendations">; movies: MovieService; taste: GetTasteProfile }): Recommend`.
  - `MOOD_CONFIG: Record<Mood, { genres: number[]; vibe: string; sortBy: string }>`.
  - `createEmitLibraryEvent(deps: { db: SupabaseClient<Database> }): EmitLibraryEvent`.
  - `registry: { getTasteProfile: GetTasteProfile; recommend: Recommend; emitLibraryEvent: EmitLibraryEvent }`. Its members are built lazily, on first call.

- [ ] **Step 1: Write the failing unit tests for the reference taste profile** in `src/lib/contracts/reference/taste.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { computeBasicTasteProfile, type RatedFilm } from "./taste";

const film = (genres: string[], directors: string[] = []) => ({ genres, keywords: [], directors, topCast: [] });

describe("computeBasicTasteProfile", () => {
  const rated: RatedFilm[] = [
    { tmdbId: 1, rating: 5, liked: false, updatedAt: "2026-09-01", movie: film(["Sci-Fi"], ["Villeneuve"]) },
    { tmdbId: 2, rating: 4.5, liked: false, updatedAt: "2026-09-03", movie: film(["Sci-Fi", "Drama"]) },
    { tmdbId: 3, rating: 1, liked: false, updatedAt: "2026-09-02", movie: film(["Horror"]) },
    { tmdbId: 4, rating: 3, liked: true, updatedAt: "2026-08-01", movie: film(["Drama"]) },
  ];
  const p = computeBasicTasteProfile("u", rated, [9]);

  it("weights genres by (rating-3)/2 (+0.25 if liked), averaged and clamped", () => {
    expect(p.topGenres[0]).toEqual({ name: "Sci-Fi", weight: 0.875 });
    expect(p.topGenres.find((g) => g.name === "Horror")?.weight).toBe(-1);
    expect(p.topGenres.every((g) => g.weight >= -1 && g.weight <= 1)).toBe(true);
    expect(p.topPeople).toEqual([{ name: "Villeneuve", weight: 1 }]);
  });

  it("builds loved/disliked (recent first) and watched", () => {
    expect(p.loved).toEqual([2, 1, 4]);
    expect(p.disliked).toEqual([3]);
    expect([...p.watched].sort()).toEqual([1, 2, 3, 4, 9]);
    expect(p.ratedCount).toBe(4);
  });

  it("handles an empty history", () => {
    expect(computeBasicTasteProfile("u", [], [])).toMatchObject({ ratedCount: 0, topGenres: [], loved: [], disliked: [] });
  });
});
```

- [ ] **Step 2: Implement `src/lib/contracts/reference/taste.ts`**

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { GetTasteProfile, TasteProfile, Weighted } from "../taste";
import type { Movie, MovieService } from "../movies";

export type RatedFilm = {
  tmdbId: number;
  rating: number;
  liked: boolean;
  updatedAt: string;
  movie?: Pick<Movie, "genres" | "keywords" | "directors" | "topCast">;
};

const clamp = (n: number) => Math.max(-1, Math.min(1, n));

function top(acc: Map<string, number[]>): Weighted[] {
  return [...acc]
    .map(([name, ws]) => ({ name, weight: clamp(ws.reduce((a, b) => a + b, 0) / ws.length) }))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
    .slice(0, 20);
}

/** Wave 0 basic profile: plain averages, no recency decay. W1-companion replaces it. */
export function computeBasicTasteProfile(userId: string, rated: RatedFilm[], watchedIds: number[]): TasteProfile {
  const genres = new Map<string, number[]>();
  const keywords = new Map<string, number[]>();
  const people = new Map<string, number[]>();
  const add = (m: Map<string, number[]>, k: string, w: number) => m.set(k, [...(m.get(k) ?? []), w]);

  for (const r of rated) {
    if (!r.movie) continue;
    const w = (r.rating - 3) / 2 + (r.liked ? 0.25 : 0);
    r.movie.genres.forEach((g) => add(genres, g, w));
    r.movie.keywords.forEach((k) => add(keywords, k, w));
    [...r.movie.directors, ...r.movie.topCast].forEach((p) => add(people, p, w));
  }

  const recent = [...rated].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    userId,
    ratedCount: rated.length,
    topGenres: top(genres),
    topKeywords: top(keywords),
    topPeople: top(people),
    loved: recent.filter((r) => r.rating >= 4.5 || r.liked).map((r) => r.tmdbId).slice(0, 25),
    disliked: recent.filter((r) => r.rating <= 2).map((r) => r.tmdbId).slice(0, 25),
    watched: new Set([...watchedIds, ...rated.map((r) => r.tmdbId)]),
  };
}

export function createBasicTaste({ db, movies }: { db: SupabaseClient<Database>; movies: MovieService }): GetTasteProfile {
  return async (userId) => {
    const [ratings, watches] = await Promise.all([
      db.from("ratings").select("tmdb_id,rating,liked,updated_at").eq("user_id", userId),
      db.from("watches").select("tmdb_id").eq("user_id", userId),
    ]);
    if (ratings.error) throw ratings.error;
    if (watches.error) throw watches.error;
    const films = new Map((await movies.getMovies(ratings.data.map((r) => r.tmdb_id), "US")).map((m) => [m.tmdbId, m]));
    return computeBasicTasteProfile(
      userId,
      ratings.data.map((r) => ({
        tmdbId: r.tmdb_id, rating: Number(r.rating), liked: r.liked, updatedAt: r.updated_at, movie: films.get(r.tmdb_id),
      })),
      watches.data.map((w) => w.tmdb_id),
    );
  };
}
```

Run: `npm run test -- src/lib/contracts/reference/taste.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 3: Write the failing unit tests for the fallback recommender** in `src/lib/contracts/reference/recommend.test.ts`

```ts
import { describe, expect, it, vi } from "vitest";
import { createFallbackRecommend } from "./recommend";
import { createMovieService } from "@/lib/movies/service";
import { createTmdb } from "@/lib/tmdb/client";
import { handleTmdbRequest } from "../../../../tests/fixtures/tmdb-data";
import type { TasteProfile } from "../taste";
import type { MovieRow } from "@/lib/tmdb/map";

const fakeFetch = async (input: RequestInfo | URL) => {
  const { status, body } = handleTmdbRequest(new URL(String(input)));
  return new Response(JSON.stringify(body), { status });
};
const tmdb = createTmdb({ apiKey: "k", baseUrl: "http://tmdb.test/3", fetch: fakeFetch, sleep: async () => {} });
const rows = new Map<number, MovieRow>();
const movies = createMovieService({
  repo: { getMany: async (ids) => ids.flatMap((i) => (rows.has(i) ? [rows.get(i)!] : [])), upsert: async (rs) => rs.forEach((r) => rows.set(r.tmdb_id, r)) },
  tmdb,
  omdb: { rtScore: async () => undefined },
});
const profile = (watched: number[]): TasteProfile => ({
  userId: "u", ratedCount: 0, topGenres: [], topKeywords: [], topPeople: [], loved: [], disliked: [], watched: new Set(watched),
});

describe("fallback recommend", () => {
  it("requires mood or vibeText", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([]) });
    await expect(rec({ userIds: ["u"], region: "US", count: 3 })).rejects.toMatchObject({ code: "invalid_request" });
  });

  it("returns count picks with reasons, excluding watched and excludeIds", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([1001, 1009]) });
    const out = await rec({ userIds: ["u"], mood: "funny", region: "US", count: 4, excludeIds: [1017] });
    expect(out).toHaveLength(4);
    for (const r of out) {
      expect([1001, 1009, 1017]).not.toContain(r.movie.tmdbId);
      expect(r.reason.length).toBeGreaterThan(0);
      expect(r.source).toBe("fallback");
    }
  });

  it("applies runtime, decade and streamable filters", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([]) });
    const out = await rec({ userIds: ["u"], mood: "surprise", runtime: "long", streamableOnly: true, region: "US", count: 20 });
    expect(out.length).toBeGreaterThan(0);
    for (const r of out) {
      expect(r.movie.runtime!).toBeGreaterThanOrEqual(120);
      expect(r.movie.providers.some((p) => p.type === "stream")).toBe(true);
    }
  });

  it("merges exclusions across all users in a room", async () => {
    const taste = vi.fn(async (id: string) => profile(id === "a" ? [1001] : [1002]));
    const rec = createFallbackRecommend({ tmdb, movies, taste });
    const out = await rec({ userIds: ["a", "b"], mood: "chill", region: "US", count: 30 });
    expect(taste).toHaveBeenCalledTimes(2);
    expect(out.map((r) => r.movie.tmdbId)).not.toContain(1001);
    expect(out.map((r) => r.movie.tmdbId)).not.toContain(1002);
  });
});
```

- [ ] **Step 4: Implement `src/lib/contracts/reference/recommend.ts`** (this ports the legacy `MOOD_MAP` from commit `2bcabdf`)

```ts
import { ApiError } from "@/lib/errors";
import type { Tmdb } from "@/lib/tmdb/client";
import type { Mood, Recommend, RecommendRequest } from "../recommend";
import type { Movie, MovieService } from "../movies";
import type { GetTasteProfile } from "../taste";

export const MOOD_CONFIG: Record<Mood, { genres: number[]; vibe: string; sortBy: string }> = {
  chill: { genres: [35, 18, 10749, 16, 10751], vibe: "soft, comforting", sortBy: "vote_average.desc" },
  intense: { genres: [28, 53, 80, 9648, 27], vibe: "high-tension", sortBy: "popularity.desc" },
  funny: { genres: [35, 16, 10751], vibe: "lighthearted", sortBy: "popularity.desc" },
  emotional: { genres: [18, 10749, 10402, 36], vibe: "tender, dramatic", sortBy: "vote_average.desc" },
  surprise: { genres: [12, 14, 878, 9648, 27, 37, 99], vibe: "unexpected", sortBy: "popularity.desc" },
};

function discoverParams(req: RecommendRequest, mood: Mood): Record<string, string> {
  const cfg = MOOD_CONFIG[mood];
  const p: Record<string, string> = {
    "vote_count.gte": "50",
    sort_by: cfg.sortBy,
    with_genres: cfg.genres.join("|"), // "|" = any of these genres
  };
  if (req.runtime === "short") p["with_runtime.lte"] = "105";
  if (req.runtime === "long") p["with_runtime.gte"] = "120";
  if (req.decade) {
    p["primary_release_date.gte"] = `${req.decade}-01-01`;
    p["primary_release_date.lte"] = `${req.decade + 9}-12-31`;
  }
  if (req.streamableOnly) {
    p.watch_region = req.region;
    p.with_watch_monetization_types = "flatrate";
  }
  return p;
}

function passes(m: Movie, req: RecommendRequest): boolean {
  if (req.runtime === "short" && m.runtime && m.runtime > 105) return false;
  if (req.runtime === "long" && m.runtime && m.runtime < 120) return false;
  if (req.decade && m.year && (m.year < req.decade || m.year > req.decade + 9)) return false;
  if (req.streamableOnly && !m.providers.some((p) => p.type === "stream")) return false;
  return true;
}

type Deps = { tmdb: Pick<Tmdb, "discover" | "recommendations">; movies: MovieService; taste: GetTasteProfile };

/** Wave 0 reference recommender (no LLM). W1-recommender replaces it. */
export function createFallbackRecommend({ tmdb, movies, taste }: Deps): Recommend {
  return async (req) => {
    if (!req.mood && !req.vibeText?.trim()) {
      throw new ApiError("invalid_request", "Pick a mood or describe a vibe.", 400);
    }
    const mood = req.mood ?? "surprise";
    const profiles = await Promise.all(req.userIds.map((id) => taste(id)));
    const excluded = new Set([...(req.excludeIds ?? []), ...profiles.flatMap((p) => [...p.watched])]);

    const params = discoverParams(req, mood);
    const [p1, p2, seeded] = await Promise.all([
      tmdb.discover({ ...params, page: "1" }),
      tmdb.discover({ ...params, page: "2" }),
      req.seedTmdbId ? tmdb.recommendations(req.seedTmdbId) : Promise.resolve({ results: [] }),
    ]);
    const ids = [...new Set([...seeded.results, ...p1.results, ...p2.results].map((r) => r.id))]
      .filter((id) => !excluded.has(id))
      .slice(0, Math.max(req.count * 3, 20));

    const vibe = MOOD_CONFIG[mood].vibe;
    return (await movies.getMovies(ids, req.region))
      .filter((m) => passes(m, req))
      .slice(0, req.count)
      .map((movie) => ({ movie, reason: `A ${vibe} pick for tonight.`, source: "fallback" as const }));
  };
}
```

Run: `npm run test -- src/lib/contracts/reference`
Expected: PASS, 7 tests.

- [ ] **Step 5: Implement `emit.ts` and `registry.ts`**

`src/lib/contracts/reference/emit.ts`:
```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { outboxRowsFor, type EmitLibraryEvent } from "../events";
import type { SyncProviderId } from "../sync";

export function createEmitLibraryEvent({ db }: { db: SupabaseClient<Database> }): EmitLibraryEvent {
  return async (e, source) => {
    const { data, error } = await db
      .from("connections").select("provider")
      .eq("user_id", e.userId).eq("status", "active").in("provider", ["trakt", "simkl"]);
    if (error) throw error;
    const rows = outboxRowsFor(e, source, data.map((c) => c.provider as SyncProviderId));
    if (rows.length === 0) return;
    const ins = await db.from("sync_outbox").insert(rows);
    if (ins.error) throw ins.error;
  };
}
```

`src/lib/contracts/registry.ts`:
```ts
import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { movieService, tmdb } from "@/lib/movies";
import type { GetTasteProfile } from "./taste";
import type { Recommend } from "./recommend";
import type { EmitLibraryEvent } from "./events";
import { createBasicTaste } from "./reference/taste";
import { createFallbackRecommend } from "./reference/recommend";
import { createEmitLibraryEvent } from "./reference/emit";

/**
 * The single place where cross-feature implementations are wired.
 * Wave 1: point these at your feature's implementation only on your own branch, and record the swap
 * as a Contract Change Request in your report. The Wave 2 integrator applies the swaps on revamp/main.
 */
let taste: GetTasteProfile | undefined;
let recommend: Recommend | undefined;
let emit: EmitLibraryEvent | undefined;

export const registry = {
  getTasteProfile: ((userId) => {
    taste ??= createBasicTaste({ db: createSupabaseAdmin(), movies: movieService() });
    return taste(userId);
  }) as GetTasteProfile,
  recommend: ((req) => {
    recommend ??= createFallbackRecommend({ tmdb: tmdb(), movies: movieService(), taste: registry.getTasteProfile });
    return recommend(req);
  }) as Recommend,
  emitLibraryEvent: ((e, source) => {
    emit ??= createEmitLibraryEvent({ db: createSupabaseAdmin() });
    return emit(e, source);
  }) as EmitLibraryEvent,
};
```

- [ ] **Step 6: Write the contract tests.** They run against whatever `registry` points to, so Wave 1 implementations have to pass them too.

`tests/contracts/taste.contract.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { registry } from "@/lib/contracts/registry";
import { admin, newUser } from "../db/helpers";

describe("contract: getTasteProfile", () => {
  it("reflects ratings and watches", async () => {
    const u = await newUser();
    await admin().from("ratings").insert([
      { user_id: u.id, tmdb_id: 1001, rating: 5 },
      { user_id: u.id, tmdb_id: 1002, rating: 1.5 },
    ]);
    await admin().from("watches").insert({ user_id: u.id, tmdb_id: 1003, watched_at: "2026-09-01" });
    const p = await registry.getTasteProfile(u.id);
    expect(p.userId).toBe(u.id);
    expect(p.ratedCount).toBe(2);
    expect(p.loved).toContain(1001);
    expect(p.disliked).toContain(1002);
    for (const id of [1001, 1002, 1003]) expect(p.watched.has(id)).toBe(true);
    for (const w of [...p.topGenres, ...p.topKeywords, ...p.topPeople]) {
      expect(w.weight).toBeGreaterThanOrEqual(-1);
      expect(w.weight).toBeLessThanOrEqual(1);
    }
  });

  it("returns an empty profile for a new user", async () => {
    const u = await newUser();
    const p = await registry.getTasteProfile(u.id);
    expect(p).toMatchObject({ ratedCount: 0, loved: [], disliked: [] });
    expect(p.watched.size).toBe(0);
  });
});
```

`tests/contracts/recommend.contract.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { registry } from "@/lib/contracts/registry";
import { admin, newUser } from "../db/helpers";

describe("contract: recommend", () => {
  it("returns at most count well-formed picks, never watched or excluded", async () => {
    const u = await newUser();
    await admin().from("watches").insert({ user_id: u.id, tmdb_id: 1001, watched_at: "2026-09-01" });
    const out = await registry.recommend({ userIds: [u.id], mood: "chill", region: "US", count: 5, excludeIds: [1002] });
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThanOrEqual(5);
    const ids = out.map((r) => r.movie.tmdbId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(1001);
    expect(ids).not.toContain(1002);
    for (const r of out) {
      expect(r.movie.title).toBeTruthy();
      expect(r.reason.trim().length).toBeGreaterThan(0);
      expect(["llm", "fallback"]).toContain(r.source);
    }
  });

  it("works for vibeText without a mood", async () => {
    const u = await newUser();
    const out = await registry.recommend({ userIds: [u.id], vibeText: "cozy and short", runtime: "short", region: "US", count: 3 });
    for (const r of out) if (r.movie.runtime) expect(r.movie.runtime).toBeLessThanOrEqual(105);
  });

  it("rejects requests with neither mood nor vibeText", async () => {
    const u = await newUser();
    await expect(registry.recommend({ userIds: [u.id], region: "US", count: 3 })).rejects.toMatchObject({ code: "invalid_request" });
  });

  it("excludes anything any room member has watched", async () => {
    const a = await newUser();
    const b = await newUser();
    await admin().from("watches").insert({ user_id: b.id, tmdb_id: 1003, watched_at: "2026-09-01" });
    const out = await registry.recommend({ userIds: [a.id, b.id], mood: "chill", region: "US", count: 20 });
    expect(out.map((r) => r.movie.tmdbId)).not.toContain(1003);
  });
});
```

`tests/contracts/emit.contract.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { registry } from "@/lib/contracts/registry";
import { admin, newUser } from "../db/helpers";

describe("contract: emitLibraryEvent", () => {
  it("queues for active Trakt/Simkl connections except the event's source", async () => {
    const u = await newUser();
    await admin().from("connections").insert([
      { user_id: u.id, provider: "trakt", status: "active" },
      { user_id: u.id, provider: "simkl", status: "needs_reauth" },
      { user_id: u.id, provider: "letterboxd", status: "active" },
    ]);
    await registry.emitLibraryEvent({ type: "watchlist_add", userId: u.id, tmdbId: 5 }, "app");
    await registry.emitLibraryEvent({ type: "watchlist_add", userId: u.id, tmdbId: 6 }, "trakt");
    const { data } = await admin().from("sync_outbox").select("provider,action,payload").eq("user_id", u.id);
    expect(data).toEqual([{ provider: "trakt", action: "watchlist_add", payload: { tmdbId: 5 } }]);
  });

  it("is a no-op without connections", async () => {
    const u = await newUser();
    await registry.emitLibraryEvent({ type: "rating_removed", userId: u.id, tmdbId: 1 }, "app");
    const { data } = await admin().from("sync_outbox").select("id").eq("user_id", u.id);
    expect(data).toEqual([]);
  });
});
```

- [ ] **Step 7: Run everything**

Run: `npm run test && npm run test:db`
Expected: all tests pass, including the 8 contract tests.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(contracts): reference taste/recommend/emit, lazy registry, contract tests

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Auth (guest sessions, OAuth sign-in, identity linking, guest merge)

**Files:**
- Create: `src/lib/auth/guest-cookie.ts`, `src/lib/auth/guest-cookie.test.ts`, `src/lib/auth/next-path.ts`, `src/lib/auth/next-path.test.ts`, `src/app/auth/sign-in/route.ts`, `src/app/auth/callback/route.ts`, `src/shell/AuthBootstrap.tsx`

**Interfaces:**
- Consumes:
  - `createSupabaseServer` and `createSupabaseAdmin` from Task 5.
  - `route` and `ApiError` from Task 6.
  - `env.appSecret()`.
  - The `merge_guest` RPC from Task 4.
- Produces:
  - `signGuest(id: string, secret: string): string`.
  - `verifyGuest(value: string | undefined, secret: string): string | null`.
  - `safeNext(value: string | null): string`.
  - `GET /auth/sign-in?provider=google|discord&next=/path[&mode=signin]`.
  - `GET /auth/callback`.
  - `<AuthBootstrap/>`, a client component that signs a visitor in anonymously if they have no session, then calls `router.refresh()`.

Flow: a guest clicks "Sign in with Google". `/auth/sign-in` sets the signed `mb_guest` cookie and calls `linkIdentity`, which keeps the same user ID, so no merge is needed. If that Google identity already belongs to another account, the callback receives `error_code=identity_already_exists`. It then restarts the flow with `mode=signin` (a plain `signInWithOAuth`). After that callback, it merges the guest's rows into the signed-in account and deletes the guest user.

- [ ] **Step 1: Write the failing tests**

`src/lib/auth/guest-cookie.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { signGuest, verifyGuest } from "./guest-cookie";

const S = randomBytes(32).toString("hex"); // from node:crypto
describe("guest cookie", () => {
  it("round-trips", () => {
    expect(verifyGuest(signGuest("abc-123", S), S)).toBe("abc-123");
  });
  it("rejects tampering, wrong secret, and junk", () => {
    const v = signGuest("abc-123", S);
    expect(verifyGuest(v.replace("abc", "xyz"), S)).toBeNull();
    expect(verifyGuest(v, randomBytes(32).toString("hex"))).toBeNull();
    expect(verifyGuest("nope", S)).toBeNull();
    expect(verifyGuest(undefined, S)).toBeNull();
  });
});
```

`src/lib/auth/next-path.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it.each([
    ["/library", "/library"],
    ["/room/ABCD?x=1", "/room/ABCD?x=1"],
    [null, "/"],
    ["https://evil.com", "/"],
    ["//evil.com", "/"],
    ["/\\evil.com", "/"],
  ])("%s -> %s", (input, out) => expect(safeNext(input)).toBe(out));
});
```

- [ ] **Step 2: Run the tests to confirm they fail**

Run: `npm run test -- src/lib/auth`
Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Implement the helpers**

`src/lib/auth/guest-cookie.ts`:
```ts
import { createHmac, timingSafeEqual } from "node:crypto";

export const GUEST_COOKIE = "mb_guest";

const mac = (id: string, secret: string) => createHmac("sha256", secret).update(id).digest("base64url");

export function signGuest(id: string, secret: string): string {
  return `${id}.${mac(id, secret)}`;
}

export function verifyGuest(value: string | undefined, secret: string): string | null {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = value.slice(0, dot);
  const given = Buffer.from(value.slice(dot + 1));
  const expected = Buffer.from(mac(id, secret));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
```

`src/lib/auth/next-path.ts`:
```ts
/** Only allow same-origin relative paths as post-login redirects. */
export function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}
```

Run: `npm run test -- src/lib/auth`
Expected: PASS, 8 tests.

- [ ] **Step 4: Implement the routes**

`src/app/auth/sign-in/route.ts`:
```ts
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/errors";
import { createSupabaseServer } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { GUEST_COOKIE, signGuest } from "@/lib/auth/guest-cookie";
import { safeNext } from "@/lib/auth/next-path";

const PROVIDERS = ["google", "discord"] as const;
type Provider = (typeof PROVIDERS)[number];

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") as Provider;
  if (!PROVIDERS.includes(provider)) throw new ApiError("bad_provider", "Unknown sign-in provider.", 400);
  const next = safeNext(url.searchParams.get("next"));
  const mode = url.searchParams.get("mode");

  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const redirectTo = `${url.origin}/auth/callback?provider=${provider}&next=${encodeURIComponent(next)}`;

  if (user?.is_anonymous) {
    (await cookies()).set(GUEST_COOKIE, signGuest(user.id, env.appSecret()), {
      httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", maxAge: 600, path: "/",
    });
  }

  const { data, error } = user?.is_anonymous && mode !== "signin"
    ? await supabase.auth.linkIdentity({ provider, options: { redirectTo } })
    : await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error || !data.url) throw new ApiError("oauth_start_failed", "Couldn't start sign-in. Try again.", 502);
  return NextResponse.redirect(data.url);
});
```

`src/app/auth/callback/route.ts`:
```ts
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route } from "@/lib/errors";
import { createSupabaseServer } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { GUEST_COOKIE, verifyGuest } from "@/lib/auth/guest-cookie";
import { safeNext } from "@/lib/auth/next-path";

export const GET = route(async (req: Request) => {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const provider = url.searchParams.get("provider") ?? "";

  // Linking failed because this identity already has an account: sign in to that account instead.
  if (url.searchParams.get("error_code") === "identity_already_exists") {
    const retry = new URL("/auth/sign-in", url.origin);
    retry.search = new URLSearchParams({ provider, next, mode: "signin" }).toString();
    return NextResponse.redirect(retry);
  }

  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/?auth_error=1", url.origin));

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/?auth_error=1", url.origin));

  const store = await cookies();
  const guestId = verifyGuest(store.get(GUEST_COOKIE)?.value, env.appSecret());
  store.delete(GUEST_COOKIE);
  if (guestId && guestId !== data.user.id) {
    const admin = createSupabaseAdmin();
    const merged = await admin.rpc("merge_guest", { p_guest: guestId, p_user: data.user.id });
    if (merged.error) console.error("guest merge failed", merged.error);
    else await admin.auth.admin.deleteUser(guestId);
  }
  return NextResponse.redirect(new URL(next, url.origin));
});
```

`src/shell/AuthBootstrap.tsx`:
```tsx
"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowser } from "@/lib/supabase/browser";

/** Every visitor gets a session: new visitors become anonymous guests so all features work immediately. */
export function AuthBootstrap() {
  const router = useRouter();
  useEffect(() => {
    const supabase = createSupabaseBrowser();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session || cancelled) return;
      const { error } = await supabase.auth.signInAnonymously();
      if (!error && !cancelled) router.refresh();
    })();
    return () => { cancelled = true; };
  }, [router]);
  return null;
}
```

- [ ] **Step 5: Check the build**

Run: `npm run typecheck && npm run build`
Expected: both succeed. The full OAuth flow is checked by hand in Task 20, Step 4, because it needs real provider credentials. The guest bootstrap is covered by the end-to-end tests in Task 19.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(auth): anonymous guests, OAuth sign-in with identity linking, signed guest merge

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Design tokens, fonts, Atmosphere, Button, Chip, Skeleton, EmptyState

**Files:**
- Create: `src/ui/tokens.css`, `src/ui/Atmosphere.tsx`, `src/ui/Button.tsx`, `src/ui/Chip.tsx`, `src/ui/Skeleton.tsx`, `src/ui/EmptyState.tsx`, `src/ui/cx.ts`, `src/ui/index.ts`, `src/ui/basics.test.tsx`
- Modify: `src/app/globals.css` (replace it), `src/app/layout.tsx` (fonts only for now; Task 17 finishes the shell)

**Interfaces:**
- Produces:
  - Tailwind colour tokens: `ink`, `ink-2`, `ink-3`, `paper`, `amber`, `amber-bright`, `neon`, `neon-red`, `bulb`, `danger`.
  - Font utilities: `font-display`, `font-sans`, `font-marquee`.
  - Easing: `ease-projector`.
  - `cx(...classes)`.
  - `<Atmosphere intensity?: "rest" | "reveal">`.
  - `<Button variant?: "primary" | "ghost" | "danger" size?: "md" | "lg" ...buttonProps>`.
  - `<Chip selected: boolean ...buttonProps>`.
  - `<Skeleton className>`.
  - `<EmptyState title body? action?>`.

- [ ] **Step 1: Write the failing test** in `src/ui/basics.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Atmosphere, Button, Chip, EmptyState } from "./index";

describe("ui basics", () => {
  it("Button renders variants and handles clicks", async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("button")).toHaveAttribute("data-variant", "primary");
  });

  it("Chip exposes selection via aria-pressed", () => {
    render(<Chip selected>Chill</Chip>);
    expect(screen.getByRole("button", { name: "Chill" })).toHaveAttribute("aria-pressed", "true");
  });

  it("EmptyState shows title, body, and action", () => {
    render(<EmptyState title="Nothing here" body="Add a film" action={<Button>Add</Button>} />);
    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.getByText("Add a film")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("Atmosphere is decorative and reflects intensity", () => {
    const { container } = render(<Atmosphere intensity="reveal" />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root).toHaveAttribute("data-intensity", "reveal");
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/ui/basics.test.tsx`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Write the tokens and global CSS**

`src/ui/tokens.css`:
```css
@theme {
  --color-ink: #0b0a0d;
  --color-ink-2: #141217;
  --color-ink-3: #1d1a21;
  --color-paper: #f3e9da;
  --color-amber: #d9b27c;
  --color-amber-bright: #f0c890;
  --color-neon: #ffcf6b;
  --color-neon-red: #ff5a4f;
  --color-bulb: #e8b04a;
  --color-danger: #e5484d;

  --font-display: var(--font-fraunces), Georgia, serif;
  --font-sans: var(--font-inter), system-ui, sans-serif;
  --font-marquee: var(--font-bebas), Impact, sans-serif;

  --ease-projector: cubic-bezier(0.2, 0.7, 0.2, 1);
  --radius-card: 14px;
}

:root {
  --dur-fast: 180ms;
  --dur-med: 400ms;
  --dur-slow: 700ms;
  --beam-opacity: 0.16;
}
:root[data-reveal="true"] {
  --beam-opacity: 0.34;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-fast: 0ms;
    --dur-med: 0ms;
    --dur-slow: 0ms;
  }
  *, *::before, *::after {
    animation-duration: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0ms !important;
  }
}

@keyframes grain {
  0%, 100% { transform: translate(0, 0); }
  25% { transform: translate(-2%, 1%); }
  50% { transform: translate(1%, -2%); }
  75% { transform: translate(2%, 2%); }
}
```

`src/app/globals.css`:
```css
@import "tailwindcss";
@import "../ui/tokens.css";

html {
  background: var(--color-ink);
  color-scheme: dark;
}
body {
  min-height: 100dvh;
  background: var(--color-ink);
  color: var(--color-paper);
  font-family: var(--font-sans);
  -webkit-tap-highlight-color: transparent;
}
.pt-safe { padding-top: env(safe-area-inset-top); }
.pb-safe { padding-bottom: env(safe-area-inset-bottom); }
.px-safe {
  padding-left: max(1rem, env(safe-area-inset-left));
  padding-right: max(1rem, env(safe-area-inset-right));
}
:focus-visible {
  outline: 2px solid var(--color-amber);
  outline-offset: 2px;
}
```

- [ ] **Step 4: Implement the components**

`src/ui/cx.ts`:
```ts
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
```

`src/ui/Atmosphere.tsx`:
```tsx
import { cx } from "./cx";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")";

/** Fixed, decorative projection-room layers: beam, grain, vignette. */
export function Atmosphere({ intensity = "rest" }: { intensity?: "rest" | "reveal" }) {
  return (
    <div aria-hidden="true" data-intensity={intensity} className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className={cx("absolute inset-0 transition-opacity duration-[var(--dur-slow)] ease-projector", intensity === "reveal" ? "opacity-100" : "opacity-60")}
        style={{
          background:
            "radial-gradient(ellipse 60% 45% at 50% -8%, rgba(255,214,150,var(--beam-opacity)), transparent 70%)," +
            "conic-gradient(from 180deg at 50% -12%, transparent 164deg, rgba(255,220,170,.10) 180deg, transparent 196deg)",
        }}
      />
      <div className="absolute -inset-[10%] opacity-[0.07] mix-blend-overlay [animation:grain_1.2s_steps(4)_infinite]" style={{ backgroundImage: GRAIN }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.65) 100%)" }} />
    </div>
  );
}
```

`src/ui/Button.tsx`:
```tsx
import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
  size?: "md" | "lg";
};

const VARIANTS = {
  primary: "bg-amber text-ink hover:bg-amber-bright",
  ghost: "border border-amber/40 text-paper hover:border-amber hover:bg-amber/10",
  danger: "border border-danger/60 text-danger hover:bg-danger/10",
};

export function Button({ variant = "ghost", size = "md", className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium transition-colors duration-[var(--dur-fast)] disabled:opacity-40",
        size === "lg" ? "px-7 text-base" : "px-5 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    />
  );
}
```

`src/ui/Chip.tsx`:
```tsx
import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export function Chip({ selected, className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        "min-h-11 rounded-full border px-4 text-sm transition-colors duration-[var(--dur-fast)]",
        selected ? "border-amber bg-amber/15 text-paper" : "border-paper/15 text-paper/70 hover:border-paper/40",
        className,
      )}
      {...rest}
    />
  );
}
```

`src/ui/Skeleton.tsx`:
```tsx
import { cx } from "./cx";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-[var(--radius-card)] bg-paper/5", className)} />;
}
```

`src/ui/EmptyState.tsx`:
```tsx
import type { ReactNode } from "react";

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <h2 className="font-display text-2xl">{title}</h2>
      {body && <p className="text-sm text-paper/60">{body}</p>}
      {action}
    </div>
  );
}
```

`src/ui/index.ts` (Tasks 13–16 add to this file):
```ts
export { cx } from "./cx";
export { Atmosphere } from "./Atmosphere";
export { Button } from "./Button";
export { Chip } from "./Chip";
export { Skeleton } from "./Skeleton";
export { EmptyState } from "./EmptyState";
```

- [ ] **Step 5: Load the fonts in `src/app/layout.tsx`** (Task 17 replaces the body)

```tsx
import type { Metadata } from "next";
import { Bebas_Neue, Fraunces, Inter } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

export const metadata: Metadata = { title: "Movie Binger" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${bebas.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
```

- [ ] **Step 6: Run the tests and the build**

Run: `npm run test -- src/ui && npm run build`
Expected: tests PASS (4) and the build succeeds.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(ui): Midnight Projection tokens, fonts, Atmosphere, Button, Chip, Skeleton, EmptyState

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Poster, MovieCard, ProviderList

**Files:**
- Create: `src/ui/Poster.tsx`, `src/ui/MovieCard.tsx`, `src/ui/ProviderList.tsx`, `src/ui/movie.test.tsx`
- Modify: `src/ui/index.ts`

**Interfaces:**
- Consumes: `Movie` and `WatchProvider` from `@/lib/contracts/movies`.
- Produces:
  - `<Poster path?: string title: string size?: "sm" | "md" | "lg" rtScore?: string priority?: boolean className?>`.
  - `<MovieCard movie: Movie children?: ReactNode (action slot) size?>`.
  - `<ProviderList providers: WatchProvider[]>`.
  - `tmdbImage(path: string, size: "w92" | "w185" | "w342" | "w500" | "w780"): string`.

- [ ] **Step 1: Write the failing test** in `src/ui/movie.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MovieCard, Poster, ProviderList, tmdbImage } from "./index";
import type { Movie } from "@/lib/contracts/movies";

const movie: Movie = {
  tmdbId: 1, title: "Arrival", year: 2016, runtime: 116, genres: ["Drama"], keywords: [], directors: [], topCast: [],
  posterPath: "/p.jpg", rtScore: "94%", providers: [],
};

describe("movie ui", () => {
  it("builds TMDB image urls", () => {
    expect(tmdbImage("/p.jpg", "w342")).toBe("https://image.tmdb.org/t/p/w342/p.jpg");
  });

  it("Poster renders an image with alt text and an RT badge", () => {
    render(<Poster path="/p.jpg" title="Arrival" rtScore="94%" />);
    expect(screen.getByRole("img", { name: "Arrival poster" })).toBeInTheDocument();
    expect(screen.getByText("94%")).toBeInTheDocument();
  });

  it("Poster falls back to a titled placeholder", () => {
    render(<Poster title="No Art" />);
    expect(screen.getByText("No Art")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "No Art poster" })).toBeNull();
  });

  it("MovieCard shows title, meta, and the action slot", () => {
    render(<MovieCard movie={movie}><button>Save</button></MovieCard>);
    expect(screen.getByRole("heading", { name: "Arrival" })).toBeInTheDocument();
    expect(screen.getByText("2016 · 1h 56m")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("ProviderList groups by type and hides when empty", () => {
    const { container, rerender } = render(<ProviderList providers={[]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ProviderList providers={[
      { name: "Netflix", logoPath: "/n.png", type: "stream" },
      { name: "Apple TV", logoPath: "/a.png", type: "rent" },
    ]} />);
    expect(screen.getByText("Stream")).toBeInTheDocument();
    expect(screen.getByText("Rent")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Netflix" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/ui/movie.test.tsx`
Expected: FAIL, because the exports don't exist.

- [ ] **Step 3: Implement the components**

`src/ui/Poster.tsx`:
```tsx
import Image from "next/image";
import { cx } from "./cx";

export const tmdbImage = (path: string, size: "w92" | "w185" | "w342" | "w500" | "w780") =>
  `https://image.tmdb.org/t/p/${size}${path}`;

const SIZES = {
  sm: { w: 92, h: 138, tmdb: "w185" as const },
  md: { w: 160, h: 240, tmdb: "w342" as const },
  lg: { w: 280, h: 420, tmdb: "w500" as const },
};

type Props = { path?: string; title: string; size?: keyof typeof SIZES; rtScore?: string; priority?: boolean; className?: string };

export function Poster({ path, title, size = "md", rtScore, priority, className }: Props) {
  const s = SIZES[size];
  return (
    <div
      className={cx("relative shrink-0 overflow-hidden rounded-[var(--radius-card)] bg-ink-3 shadow-[0_18px_50px_rgba(255,200,120,.12)]", className)}
      style={{ width: s.w, aspectRatio: "2 / 3" }}
    >
      {path ? (
        <Image src={tmdbImage(path, s.tmdb)} alt={`${title} poster`} width={s.w} height={s.h} priority={priority} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-end bg-gradient-to-b from-ink-3 to-ink p-3">
          <span className="font-display text-sm leading-tight text-paper/80">{title}</span>
        </div>
      )}
      {rtScore && (
        <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-paper">🍅 {rtScore}</span>
      )}
    </div>
  );
}
```

`src/ui/MovieCard.tsx`:
```tsx
import type { ReactNode } from "react";
import type { Movie } from "@/lib/contracts/movies";
import { Poster } from "./Poster";

export const formatRuntime = (min?: number) => (min ? `${Math.floor(min / 60)}h ${min % 60}m` : undefined);

export function MovieCard({ movie, children, size = "md" }: { movie: Movie; children?: ReactNode; size?: "sm" | "md" }) {
  const meta = [movie.year, formatRuntime(movie.runtime)].filter(Boolean).join(" · ");
  return (
    <article className="flex w-fit flex-col gap-2">
      <Poster path={movie.posterPath} title={movie.title} size={size} rtScore={movie.rtScore} />
      <div className="max-w-[160px]">
        <h3 className="font-display text-base leading-tight">{movie.title}</h3>
        {meta && <p className="text-xs text-paper/50">{meta}</p>}
      </div>
      {children}
    </article>
  );
}
```

`src/ui/ProviderList.tsx`:
```tsx
import Image from "next/image";
import type { WatchProvider } from "@/lib/contracts/movies";
import { tmdbImage } from "./Poster";

const LABEL = { stream: "Stream", rent: "Rent", buy: "Buy" } as const;

export function ProviderList({ providers }: { providers: WatchProvider[] }) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {(["stream", "rent", "buy"] as const).map((type) => {
        const list = providers.filter((p) => p.type === type);
        if (list.length === 0) return null;
        return (
          <div key={type} className="flex items-center gap-2">
            <span className="w-12 text-[11px] uppercase tracking-[0.2em] text-paper/40">{LABEL[type]}</span>
            {list.map((p) => (
              <Image key={p.name} src={tmdbImage(p.logoPath, "w92")} alt={p.name} title={p.name} width={28} height={28} className="rounded-md" />
            ))}
          </div>
        );
      })}
    </div>
  );
}
```

Add to `src/ui/index.ts`:
```ts
export { Poster, tmdbImage } from "./Poster";
export { MovieCard, formatRuntime } from "./MovieCard";
export { ProviderList } from "./ProviderList";
```

- [ ] **Step 4: Run the tests to confirm they pass**

Run: `npm run test -- src/ui`
Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(ui): Poster, MovieCard, ProviderList

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: StarRating (half stars, heart, keyboard accessible)

**Files:**
- Create: `src/ui/StarRating.tsx`, `src/ui/StarRating.test.tsx`
- Modify: `src/ui/index.ts`

**Interfaces:**
- Produces: `<StarRating value: number | null onChange?: (v: number | null) => void liked?: boolean onLikedChange?: (l: boolean) => void readOnly?: boolean label?: string>`.
  - `null` means not rated.
  - Clicking the current value clears it.
  - Keyboard: ←/↓ lowers by 0.5, →/↑ raises by 0.5, Home clears, End sets 5.

- [ ] **Step 1: Write the failing test** in `src/ui/StarRating.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StarRating } from "./StarRating";

describe("StarRating", () => {
  it("sets half and whole stars by clicking", async () => {
    const onChange = vi.fn();
    render(<StarRating value={null} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Rate 3.5 stars" }));
    await userEvent.click(screen.getByRole("button", { name: "Rate 5 stars" }));
    expect(onChange.mock.calls).toEqual([[3.5], [5]]);
  });

  it("clicking the current value clears it", async () => {
    const onChange = vi.fn();
    render(<StarRating value={4} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Rate 4 stars" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("is a keyboard slider", async () => {
    const onChange = vi.fn();
    render(<StarRating value={3} onChange={onChange} label="Your rating" />);
    const slider = screen.getByRole("slider", { name: "Your rating" });
    expect(slider).toHaveAttribute("aria-valuenow", "3");
    expect(slider).toHaveAttribute("aria-valuetext", "3 stars");
    slider.focus();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{ArrowLeft}");
    await userEvent.keyboard("{End}");
    await userEvent.keyboard("{Home}");
    expect(onChange.mock.calls).toEqual([[3.5], [2.5], [5], [null]]);
  });

  it("does not go below 0.5 with ArrowLeft, and ArrowRight from empty starts at 0.5", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<StarRating value={0.5} onChange={onChange} />);
    screen.getByRole("slider").focus();
    await userEvent.keyboard("{ArrowLeft}");
    rerender(<StarRating value={null} onChange={onChange} />);
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange.mock.calls).toEqual([[0.5], [0.5]]);
  });

  it("toggles the heart", async () => {
    const onLiked = vi.fn();
    render(<StarRating value={null} liked={false} onLikedChange={onLiked} />);
    await userEvent.click(screen.getByRole("button", { name: "Like" }));
    expect(onLiked).toHaveBeenCalledWith(true);
  });

  it("readOnly renders no buttons", () => {
    render(<StarRating value={4.5} readOnly />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("img", { name: "4.5 stars" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/ui/StarRating.test.tsx`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `src/ui/StarRating.tsx`**

```tsx
"use client";
import type { KeyboardEvent } from "react";
import { cx } from "./cx";

type Props = {
  value: number | null;
  onChange?: (v: number | null) => void;
  liked?: boolean;
  onLikedChange?: (liked: boolean) => void;
  readOnly?: boolean;
  label?: string;
};

const clampRating = (v: number) => Math.min(5, Math.max(0.5, v));

function Star({ fill }: { fill: 0 | 0.5 | 1 }) {
  return (
    <span className="relative inline-block h-7 w-7 text-2xl leading-7" aria-hidden="true">
      <span className="absolute inset-0 text-paper/20">★</span>
      <span className="absolute inset-0 overflow-hidden text-amber" style={{ width: `${fill * 100}%` }}>★</span>
    </span>
  );
}

export function StarRating({ value, onChange, liked, onLikedChange, readOnly, label = "Rating" }: Props) {
  const v = value ?? 0;
  const stars = [1, 2, 3, 4, 5].map((i) => (v >= i ? 1 : v >= i - 0.5 ? 0.5 : 0) as 0 | 0.5 | 1);

  if (readOnly) {
    return (
      <span role="img" aria-label={`${v} stars`} className="inline-flex">
        {stars.map((f, i) => <Star key={i} fill={f} />)}
      </span>
    );
  }

  const set = (next: number) => onChange?.(value === next ? null : next);
  const onKeyDown = (e: KeyboardEvent) => {
    const map: Record<string, () => number | null> = {
      ArrowRight: () => clampRating(v + 0.5),
      ArrowUp: () => clampRating(v + 0.5),
      ArrowLeft: () => clampRating(v - 0.5),
      ArrowDown: () => clampRating(v - 0.5),
      Home: () => null,
      End: () => 5,
    };
    if (!map[e.key]) return;
    e.preventDefault();
    onChange?.(map[e.key]());
  };

  return (
    <div className="inline-flex items-center gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={v}
        aria-valuetext={value === null ? "Not rated" : `${v} stars`}
        onKeyDown={onKeyDown}
        className="inline-flex rounded-md"
      >
        {stars.map((fill, i) => (
          <span key={i} className="relative">
            <Star fill={fill} />
            <button type="button" tabIndex={-1} aria-label={`Rate ${i + 0.5} stars`} onClick={() => set(i + 0.5)} className="absolute inset-y-0 left-0 w-1/2" />
            <button type="button" tabIndex={-1} aria-label={`Rate ${i + 1} stars`} onClick={() => set(i + 1)} className="absolute inset-y-0 right-0 w-1/2" />
          </span>
        ))}
      </div>
      {onLikedChange && (
        <button
          type="button"
          aria-label="Like"
          aria-pressed={!!liked}
          onClick={() => onLikedChange(!liked)}
          className={cx("min-h-11 min-w-11 text-2xl transition-colors", liked ? "text-neon-red" : "text-paper/30 hover:text-paper/60")}
        >
          ♥
        </button>
      )}
    </div>
  );
}
```

Add to `src/ui/index.ts`:
```ts
export { StarRating } from "./StarRating";
```

- [ ] **Step 4: Run the tests to confirm they pass**

Run: `npm run test -- src/ui/StarRating.test.tsx`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(ui): accessible half-star StarRating with like toggle

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Sheet and Toast

**Files:**
- Create: `src/ui/Sheet.tsx`, `src/ui/Toast.tsx`, `src/ui/overlay.test.tsx`
- Modify: `src/ui/index.ts`

**Interfaces:**
- Produces:
  - `<Sheet open: boolean onClose: () => void title: string children>`. It renders into a portal on `document.body`. On mobile it's a bottom sheet with a drag handle; from `md` up it's a right-hand side panel. Escape and a click on the backdrop close it, and it locks page scrolling while open.
  - `<ToastProvider>` and `useToast()`, which returns `{ show(t: { kind: "error" | "success" | "info"; message: string }): void }`. Toasts dismiss themselves after 4 seconds.
  - `toastFromApiError(show, err: { message: string })`, a helper.

- [ ] **Step 1: Write the failing test** in `src/ui/overlay.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sheet, ToastProvider, useToast } from "./index";

describe("Sheet", () => {
  it("renders a labelled modal dialog and closes on Escape and backdrop", async () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Trailer"><p>video</p></Sheet>);
    const dialog = screen.getByRole("dialog", { name: "Trailer" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByTestId("sheet-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders nothing when closed", () => {
    render(<Sheet open={false} onClose={() => {}} title="X">hidden</Sheet>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Toast", () => {
  function Trigger() {
    const { show } = useToast();
    return <button onClick={() => show({ kind: "error", message: "Sync failed" })}>fire</button>;
  }

  it("announces toasts politely and auto-dismisses after 4s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ToastProvider><Trigger /></ToastProvider>);
    await user.click(screen.getByRole("button", { name: "fire" }));
    expect(screen.getByRole("status")).toHaveTextContent("Sync failed");
    act(() => { vi.advanceTimersByTime(4100); });
    expect(screen.getByRole("status")).not.toHaveTextContent("Sync failed");
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/ui/overlay.test.tsx`
Expected: FAIL, because the exports don't exist.

- [ ] **Step 3: Implement the components**

`src/ui/Sheet.tsx`:
```tsx
"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode };

export function Sheet({ open, onClose, title, children }: Props) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div data-testid="sheet-backdrop" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="pb-safe absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl border-t border-paper/10 bg-ink-2 p-5 outline-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:border-l md:border-t-0"
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-paper/20 md:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="font-display text-xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 text-paper/60 hover:text-paper">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
```

`src/ui/Toast.tsx`:
```tsx
"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { cx } from "./cx";

type Toast = { id: number; kind: "error" | "success" | "info"; message: string };
type Ctx = { show: (t: Omit<Toast, "id">) => void };

const ToastContext = createContext<Ctx | null>(null);
let seq = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((t: Omit<Toast, "id">) => {
    const id = ++seq;
    setToasts((list) => [...list, { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cx(
              "pointer-events-auto rounded-full border px-4 py-2 text-sm shadow-lg backdrop-blur",
              t.kind === "error" ? "border-danger/50 bg-danger/15" : t.kind === "success" ? "border-amber/50 bg-amber/15" : "border-paper/20 bg-ink-2/90",
            )}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): Ctx {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

export const toastFromApiError = (show: Ctx["show"], err: { message: string }) => show({ kind: "error", message: err.message });
```

Add to `src/ui/index.ts`:
```ts
export { Sheet } from "./Sheet";
export { ToastProvider, useToast, toastFromApiError } from "./Toast";
```

- [ ] **Step 4: Run the tests to confirm they pass**

Run: `npm run test -- src/ui/overlay.test.tsx`
Expected: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(ui): Sheet (bottom sheet / side panel) and Toast provider

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 16: Marquee and the `/dev/ui` gallery

**Files:**
- Create: `src/ui/Marquee.tsx`, `src/ui/marquee.css`, `src/ui/Marquee.test.tsx`, `src/app/dev/ui/page.tsx`, `src/app/dev/ui/Gallery.tsx`
- Modify: `src/ui/index.ts`, `src/app/globals.css` (import `marquee.css`)

**Interfaces:**
- Produces: `<Marquee label: string title: string subtitle?: string animateIn?: boolean celebrate?: boolean children?: ReactNode>`. This is the only component that uses the neon, bulb and Bebas Neue style.

- [ ] **Step 1: Write the failing test** in `src/ui/Marquee.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Marquee } from "./Marquee";

describe("Marquee", () => {
  it("announces the title in a live region", () => {
    render(<Marquee label="Tonight's pick" title="Arrival" subtitle="2016 · 116 min" />);
    const region = screen.getByRole("status");
    expect(region).toHaveTextContent("Tonight's pick");
    expect(screen.getByRole("heading", { level: 2, name: "Arrival" })).toBeInTheDocument();
    expect(screen.getByText("2016 · 116 min")).toBeInTheDocument();
  });

  it("flags animation and celebration state", () => {
    render(<Marquee label="Room" title="It's a match" celebrate animateIn={false} />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("data-celebrate", "true");
    expect(region).toHaveAttribute("data-animate", "false");
    expect(region.querySelectorAll(".marquee-confetti > span").length).toBe(14);
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/ui/Marquee.test.tsx`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement the Marquee**

`src/ui/marquee.css`:
```css
.marquee-frame {
  position: relative;
  border: 3px solid var(--color-bulb);
  border-radius: 10px;
  padding: 18px 22px;
  background: rgba(11, 10, 13, 0.82);
  box-shadow: 0 0 0 6px var(--color-ink), 0 0 0 8px rgb(232 176 74 / 0.35), 0 0 60px rgb(255 138 61 / 0.25);
  text-align: center;
}
.marquee-frame::before {
  content: "";
  position: absolute;
  inset: -11px;
  border: 6px dotted var(--color-bulb);
  border-radius: 14px;
  filter: drop-shadow(0 0 4px var(--color-neon));
  animation: bulb-chase 1.6s steps(2) infinite;
  pointer-events: none;
}
[data-celebrate="true"] .marquee-frame::before { animation-duration: 0.5s; }
.marquee-title {
  font-family: var(--font-marquee);
  color: var(--color-neon);
  letter-spacing: 0.04em;
  line-height: 0.95;
  text-transform: uppercase;
  text-shadow: 0 0 10px #ff8a3d, 0 0 28px rgb(255 61 61 / 0.55);
}
.marquee-label {
  font-family: var(--font-marquee);
  color: var(--color-neon-red);
  letter-spacing: 0.22em;
  text-transform: uppercase;
}
[data-animate="true"] .marquee-frame { animation: flicker-on 900ms var(--ease-projector) both; }
.marquee-confetti {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
}
.marquee-confetti > span {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--color-bulb);
  box-shadow: 0 0 8px var(--color-neon);
  animation: confetti 1.4s var(--ease-projector) forwards;
}
@keyframes bulb-chase { 50% { opacity: 0.45; } }
@keyframes flicker-on {
  0% { opacity: 0; filter: brightness(0.3); }
  20% { opacity: 1; filter: brightness(1.4); }
  28% { opacity: 0.4; }
  40%, 100% { opacity: 1; filter: none; }
}
@keyframes confetti {
  from { transform: translate(-50%, -50%) scale(0.4); opacity: 1; }
  to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1); opacity: 0; }
}
```

Append this line to `src/app/globals.css`, straight after the tokens import:
```css
@import "../ui/marquee.css";
```

`src/ui/Marquee.tsx`:
```tsx
import type { CSSProperties, ReactNode } from "react";

type Props = { label: string; title: string; subtitle?: string; animateIn?: boolean; celebrate?: boolean; children?: ReactNode };

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return { "--dx": `${Math.round(Math.cos(angle) * 180)}px`, "--dy": `${Math.round(Math.sin(angle) * 140)}px`, animationDelay: `${(i % 4) * 60}ms` } as CSSProperties;
});

/** The ONLY place the neon-marquee style is allowed. Reserve for big moments (spec §3). */
export function Marquee({ label, title, subtitle, animateIn = true, celebrate = false, children }: Props) {
  return (
    <section role="status" aria-live="polite" data-animate={animateIn} data-celebrate={celebrate} className="relative mx-auto w-full max-w-md px-3 py-4">
      <div className="marquee-frame">
        <p className="marquee-label text-sm">{label}</p>
        <h2 className="marquee-title mt-1 text-5xl sm:text-6xl">{title}</h2>
        {subtitle && <p className="mt-2 font-display text-sm italic text-paper/80">{subtitle}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
      {celebrate && (
        <div className="marquee-confetti" aria-hidden="true">
          {CONFETTI.map((style, i) => <span key={i} style={style} />)}
        </div>
      )}
    </section>
  );
}
```

Add to `src/ui/index.ts`:
```ts
export { Marquee } from "./Marquee";
```

Run: `npm run test -- src/ui/Marquee.test.tsx`
Expected: PASS, 2 tests.

- [ ] **Step 4: Build the gallery**

`src/app/dev/ui/page.tsx`:
```tsx
import type { Metadata } from "next";
import { Gallery } from "./Gallery";

export const metadata: Metadata = { title: "UI gallery", robots: { index: false } };

export default function Page() {
  return <Gallery />;
}
```

`src/app/dev/ui/Gallery.tsx`:
```tsx
"use client";
import { useState } from "react";
import type { Movie } from "@/lib/contracts/movies";
import { Button, Chip, EmptyState, Marquee, MovieCard, ProviderList, Sheet, Skeleton, StarRating, useToast } from "@/ui";

const demo: Movie = {
  tmdbId: 329865, title: "Arrival", year: 2016, runtime: 116, genres: ["Drama", "Science Fiction"], keywords: [], directors: ["Denis Villeneuve"],
  topCast: [], rtScore: "94%", providers: [{ name: "Paramount+", logoPath: "/h5DcR0J2EESLitnhR8xLG1QymTE.jpg", type: "stream" }],
};

export function Gallery() {
  const [rating, setRating] = useState<number | null>(3.5);
  const [liked, setLiked] = useState(false);
  const [mood, setMood] = useState("chill");
  const [sheet, setSheet] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const { show } = useToast();

  return (
    <div className="px-safe mx-auto flex max-w-3xl flex-col gap-10 py-10">
      <h1 className="font-display text-4xl">UI gallery</h1>
      <section className="flex flex-wrap gap-3">
        <Button variant="primary">Primary</Button>
        <Button>Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button onClick={() => show({ kind: "success", message: "Saved to watchlist" })}>Toast</Button>
        <Button onClick={() => setSheet(true)}>Open sheet</Button>
      </section>
      <section className="flex flex-wrap gap-2">
        {["chill", "intense", "funny", "emotional", "surprise"].map((m) => (
          <Chip key={m} selected={mood === m} onClick={() => setMood(m)}>{m}</Chip>
        ))}
      </section>
      <StarRating value={rating} onChange={setRating} liked={liked} onLikedChange={setLiked} label="Demo rating" />
      <section className="flex gap-6">
        <MovieCard movie={demo}><ProviderList providers={demo.providers} /></MovieCard>
        <div className="flex flex-col gap-2"><Skeleton className="h-60 w-40" /><Skeleton className="h-4 w-32" /></div>
      </section>
      <Marquee label="Tonight's pick" title={celebrate ? "It's a match" : "Arrival"} subtitle="slow-burn, cerebral, hopeful" celebrate={celebrate} key={String(celebrate)}>
        <Button variant="primary" onClick={() => setCelebrate((c) => !c)}>Toggle celebrate</Button>
      </Marquee>
      <EmptyState title="Your watchlist is empty" body="Save films from Tonight to see them here." />
      <Sheet open={sheet} onClose={() => setSheet(false)} title="Trailer">
        <p className="text-paper/70">Sheet content.</p>
      </Sheet>
    </div>
  );
}
```

`/dev/ui` uses `useToast`, so it can't render until Task 17 adds `ToastProvider` to the layout. Build now anyway, to confirm the code compiles:

Run: `npm run test -- src/ui && npm run typecheck`
Expected: PASS, and typecheck exits with code 0.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(ui): neon Marquee for big moments, /dev/ui gallery

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 17: App shell (layout, nav, stub routes, fallback home, LibraryActions placeholder)

**Files:**
- Create: `src/shell/nav.ts`, `src/shell/BottomTabs.tsx`, `src/shell/TopNav.tsx`, `src/shell/SignInSheet.tsx`, `src/shell/AccountButton.tsx`, `src/shell/shell.test.tsx`, `src/lib/contracts/components.tsx`, `src/app/library/page.tsx`, `src/app/settings/connections/page.tsx`, `src/app/room/new/page.tsx`, `src/app/room/[code]/page.tsx`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`

**Interfaces:**
- Consumes: everything in `src/ui`, `AuthBootstrap` from Task 11, `registry.recommend` from Task 10, and `createSupabaseServer` / `createSupabaseBrowser`.
- Produces:
  - `NAV_ITEMS: { href: string; label: string; icon: string; match: (path: string) => boolean }[]`.
  - `<LibraryActions tmdbId: number />` from `@/lib/contracts/components`. It's a placeholder with only a watchlist toggle; W1-companion replaces it in Wave 2.
  - Stub pages for every Wave 1 route.

- [ ] **Step 1: Write the failing test** in `src/shell/shell.test.tsx`

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/room/ABCD" }));

import { BottomTabs } from "./BottomTabs";
import { NAV_ITEMS } from "./nav";

describe("shell nav", () => {
  it("has the four primary destinations", () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual(["Tonight", "Library", "Rooms", "Settings"]);
  });

  it("marks the active tab with aria-current", () => {
    render(<BottomTabs />);
    expect(screen.getByRole("link", { name: /Rooms/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Tonight/ })).not.toHaveAttribute("aria-current");
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails**

Run: `npm run test -- src/shell`
Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Implement the nav**

`src/shell/nav.ts`:
```ts
export const NAV_ITEMS = [
  { href: "/", label: "Tonight", icon: "✦", match: (p: string) => p === "/" },
  { href: "/library", label: "Library", icon: "▤", match: (p: string) => p.startsWith("/library") },
  { href: "/room/new", label: "Rooms", icon: "◎", match: (p: string) => p.startsWith("/room") },
  { href: "/settings/connections", label: "Settings", icon: "⚙", match: (p: string) => p.startsWith("/settings") },
];
```

`src/shell/BottomTabs.tsx`:
```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/ui";
import { NAV_ITEMS } from "./nav";

export function BottomTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-paper/10 bg-ink/90 backdrop-blur md:hidden">
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const active = item.match(path);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]", active ? "text-amber" : "text-paper/50")}
              >
                <span aria-hidden="true" className="text-lg leading-none">{item.icon}</span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

`src/shell/TopNav.tsx`:
```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/ui";
import { NAV_ITEMS } from "./nav";

export function TopNav({ account }: { account: ReactNode }) {
  const path = usePathname();
  return (
    <header className="pt-safe px-safe sticky top-0 z-40 hidden border-b border-paper/5 bg-ink/70 backdrop-blur md:block">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
        <Link href="/" className="font-display text-xl tracking-tight">Movie Binger</Link>
        <nav aria-label="Primary">
          <ul className="flex gap-6 text-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={item.match(path) ? "page" : undefined}
                  className={cx("transition-colors", item.match(path) ? "text-amber" : "text-paper/60 hover:text-paper")}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {account}
      </div>
    </header>
  );
}
```

`src/shell/SignInSheet.tsx`:
```tsx
"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Button, Sheet } from "@/ui";

export function SignInSheet() {
  const [open, setOpen] = useState(false);
  const next = encodeURIComponent(usePathname());
  return (
    <>
      <Button onClick={() => setOpen(true)}>Sign in</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Keep your library">
        <p className="mb-5 text-sm text-paper/60">Sign in to save ratings across devices. Anything you've done as a guest comes with you.</p>
        <div className="flex flex-col gap-3">
          <a className="contents" href={`/auth/sign-in?provider=google&next=${next}`}><Button variant="primary" size="lg">Continue with Google</Button></a>
          <a className="contents" href={`/auth/sign-in?provider=discord&next=${next}`}><Button size="lg">Continue with Discord</Button></a>
        </div>
      </Sheet>
    </>
  );
}
```

`src/shell/AccountButton.tsx`:
```tsx
import Image from "next/image";
import { createSupabaseServer } from "@/lib/supabase/server";
import { SignInSheet } from "./SignInSheet";

export async function AccountButton() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return <SignInSheet />;
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  const name = (user.user_metadata?.full_name as string | undefined) ?? "You";
  return avatar
    ? <Image src={avatar} alt={name} width={32} height={32} className="rounded-full" />
    : <span className="grid h-8 w-8 place-items-center rounded-full bg-amber/20 text-sm">{name[0]}</span>;
}
```

Allow avatar hosts in `next.config.ts`. Add these entries to `remotePatterns`:
```ts
{ protocol: "https", hostname: "lh3.googleusercontent.com" },
{ protocol: "https", hostname: "cdn.discordapp.com" },
```

- [ ] **Step 4: Add the `LibraryActions` placeholder** in `src/lib/contracts/components.tsx`

```tsx
"use client";
import { useEffect, useState } from "react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { Button, useToast } from "@/ui";

/**
 * Cross-feature library actions (spec §7.2). Wave 0 placeholder: watchlist toggle only, writing
 * directly to the database without emitting outbox events. W1-companion's full component
 * (rate / like / watched / watchlist + emitLibraryEvent) is swapped in here during Wave 2.
 */
export function LibraryActions({ tmdbId }: { tmdbId: number }) {
  const supabase = createSupabaseBrowser();
  const { show } = useToast();
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.from("watchlist").select("tmdb_id").eq("tmdb_id", tmdbId).maybeSingle()
      .then(({ data }) => setSaved(!!data));
  }, [supabase, tmdbId]);

  async function toggle() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = saved
      ? await supabase.from("watchlist").delete().eq("user_id", user.id).eq("tmdb_id", tmdbId)
      : await supabase.from("watchlist").insert({ user_id: user.id, tmdb_id: tmdbId });
    if (error) return show({ kind: "error", message: "Couldn't update your watchlist." });
    setSaved(!saved);
  }

  return (
    <Button onClick={toggle} disabled={saved === null} aria-pressed={!!saved}>
      {saved ? "✓ On watchlist" : "+ Watchlist"}
    </Button>
  );
}
```

- [ ] **Step 5: Write the layout**, replacing all of `src/app/layout.tsx`

```tsx
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Fraunces, Inter } from "next/font/google";
import { Atmosphere, ToastProvider } from "@/ui";
import { AuthBootstrap } from "@/shell/AuthBootstrap";
import { BottomTabs } from "@/shell/BottomTabs";
import { TopNav } from "@/shell/TopNav";
import { AccountButton } from "@/shell/AccountButton";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["opsz"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

export const metadata: Metadata = {
  title: { default: "Movie Binger", template: "%s · Movie Binger" },
  description: "Tonight's movie, picked for you — or for the whole group.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Movie Binger" },
};

export const viewport: Viewport = {
  themeColor: "#0b0a0d",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${bebas.variable}`}>
      <body className="antialiased">
        <ToastProvider>
          <Atmosphere />
          <AuthBootstrap />
          <TopNav account={<AccountButton />} />
          <main className="px-safe pt-safe mx-auto min-h-dvh max-w-6xl pb-28 md:pb-12">{children}</main>
          <BottomTabs />
        </ToastProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 6: Add the stub routes and the fallback home**

Each of these four stubs follows the same pattern. The path and title for each:
- `src/app/library/page.tsx`: "Your library"
- `src/app/settings/connections/page.tsx`: "Connections"
- `src/app/room/new/page.tsx`: "Movie night"
- `src/app/room/[code]/page.tsx`: "Room"

For example, the library stub:
```tsx
import { EmptyState } from "@/ui";

export const metadata = { title: "Your library" };

export default function Page() {
  return <EmptyState title="Your library" body="Coming soon." />;
}
```
The room page takes `{ params }: { params: Promise<{ code: string }> }`, awaits it, and renders `title={\`Room ${code.toUpperCase()}\`}`.

`src/app/page.tsx` (W1-tonight replaces this):
```tsx
import { createSupabaseServer } from "@/lib/supabase/server";
import { registry } from "@/lib/contracts/registry";
import { LibraryActions } from "@/lib/contracts/components";
import type { Recommendation } from "@/lib/contracts/recommend";
import { EmptyState, Marquee, MovieCard, Skeleton } from "@/ui";

export default async function Home() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    // AuthBootstrap signs the visitor in as a guest and refreshes.
    return <div className="flex gap-4 py-10">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-60 w-40" />)}</div>;
  }
  const { data: profile } = await supabase.from("profiles").select("region").eq("id", user.id).maybeSingle();
  let picks: Recommendation[] = [];
  try {
    picks = await registry.recommend({ userIds: [user.id], mood: "chill", region: profile?.region ?? "US", count: 6 });
  } catch (e) {
    console.error("home: recommend failed", e);
  }
  if (picks.length === 0) return <EmptyState title="The projector's warming up" body="We couldn't find picks right now. Try again in a moment." />;

  const [top, ...rest] = picks;
  return (
    <div className="flex flex-col gap-10 py-8">
      <Marquee label="Tonight's pick" title={top.movie.title} subtitle={top.reason} />
      <ul className="flex gap-4 overflow-x-auto pb-2">
        {rest.map((r) => (
          <li key={r.movie.tmdbId}><MovieCard movie={r.movie}><LibraryActions tmdbId={r.movie.tmdbId} /></MovieCard></li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 7: Run the tests and check the app by hand**

Run: `npm run test && npm run build`
Expected: every unit test passes and the build succeeds.

Then check it by hand, running `npm run fake-tmdb` in one terminal and `TMDB_BASE_URL=http://localhost:4010/3 npm run dev` in another. Open http://localhost:3000 at a 390 px wide viewport:
- A skeleton shows first, then the marquee "Tonight's pick" with a Fixture Film title and a row of cards.
- The bottom tabs are visible on mobile, and the top nav from `md` width up.
- "+ Watchlist" toggles.
- `/dev/ui` renders every component.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(shell): mobile-first app shell, nav, stub routes, fallback home, LibraryActions placeholder

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 18: PWA (manifest, icons, service worker, offline screen, install hint)

**Files:**
- Create: `src/app/manifest.ts`, `src/app/icons/[name]/route.tsx`, `src/app/apple-icon.tsx`, `public/sw.js`, `src/app/offline/page.tsx`, `src/shell/RegisterServiceWorker.tsx`, `src/shell/InstallHint.tsx`, `src/shell/install-hint.ts`, `src/shell/install-hint.test.ts`
- Modify: `src/app/layout.tsx` (mount `RegisterServiceWorker` and `InstallHint`)

**Interfaces:**
- Produces:
  - `/manifest.webmanifest`.
  - `/icons/192`, `/icons/512` and `/icons/maskable-512`.
  - `/apple-icon`.
  - `/offline`.
  - `shouldShowInstallHint(state: { visits: number; dismissed: boolean; standalone: boolean }): boolean`.

- [ ] **Step 1: Write the failing test** in `src/shell/install-hint.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { shouldShowInstallHint } from "./install-hint";

describe("shouldShowInstallHint", () => {
  it("shows from the 2nd visit when not installed or dismissed", () => {
    expect(shouldShowInstallHint({ visits: 1, dismissed: false, standalone: false })).toBe(false);
    expect(shouldShowInstallHint({ visits: 2, dismissed: false, standalone: false })).toBe(true);
    expect(shouldShowInstallHint({ visits: 5, dismissed: true, standalone: false })).toBe(false);
    expect(shouldShowInstallHint({ visits: 5, dismissed: false, standalone: true })).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to confirm it fails, then implement `src/shell/install-hint.ts`**

Run: `npm run test -- src/shell/install-hint.test.ts`
Expected: FAIL, because the module isn't found.

```ts
export function shouldShowInstallHint(s: { visits: number; dismissed: boolean; standalone: boolean }): boolean {
  return s.visits >= 2 && !s.dismissed && !s.standalone;
}
```

Run: `npm run test -- src/shell/install-hint.test.ts`
Expected: PASS.

- [ ] **Step 3: Add the manifest and icons**

`src/app/manifest.ts`:
```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Movie Binger",
    short_name: "Binger",
    description: "Tonight's movie, picked for you — or for the whole group.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0a0d",
    theme_color: "#0b0a0d",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
```

`src/app/icons/[name]/route.tsx`:
```tsx
import { ImageResponse } from "next/og";

const SIZES: Record<string, { size: number; pad: number }> = {
  "192": { size: 192, pad: 0 },
  "512": { size: 512, pad: 0 },
  "maskable-512": { size: 512, pad: 0.2 }, // content stays inside the maskable safe zone
};

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const spec = SIZES[(await params).name];
  if (!spec) return new Response("Not found", { status: 404 });
  const { size, pad } = spec;
  return new ImageResponse(
    (
      <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(circle at 50% 0%, rgba(255,214,150,.45), #0b0a0d 65%)" }}>
        <div style={{ display: "flex", fontSize: size * (0.42 - pad * 0.6), color: "#ffcf6b", fontWeight: 700, letterSpacing: -2 }}>MB</div>
      </div>
    ),
    { width: size, height: size },
  );
}
```

`src/app/apple-icon.tsx`:
```tsx
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: 180, height: 180, display: "flex", alignItems: "center", justifyContent: "center",
        background: "radial-gradient(circle at 50% 0%, rgba(255,214,150,.45), #0b0a0d 65%)", color: "#ffcf6b", fontSize: 76, fontWeight: 700 }}>
        MB
      </div>
    ),
    size,
  );
}
```

- [ ] **Step 4: Add the service worker, the offline page and the client components**

`public/sw.js`:
```js
// Movie Binger service worker: caches the app shell and static assets, plus an offline fallback.
// Never caches /api or Supabase traffic (spec §3a).
const CACHE = "mb-shell-v1";
const PRECACHE = ["/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline")));
    return;
  }
  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit ?? fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })),
    );
  }
});
```

`src/app/offline/page.tsx`:
```tsx
import { EmptyState } from "@/ui";

export const metadata = { title: "Offline" };

export default function Offline() {
  return <EmptyState title="The projector's off" body="You're offline. Reconnect and we'll roll the film." />;
}
```

`src/shell/RegisterServiceWorker.tsx`:
```tsx
"use client";
import { useEffect } from "react";

export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("sw registration failed", e));
  }, []);
  return null;
}
```

`src/shell/InstallHint.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { Button } from "@/ui";
import { shouldShowInstallHint } from "./install-hint";

type BIPEvent = Event & { prompt: () => Promise<void> };

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
}

export function InstallHint() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const visits = Number(read("mb_visits") ?? "0") + 1;
    write("mb_visits", String(visits));
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setShow(shouldShowInstallHint({ visits, dismissed: read("mb_install_dismissed") === "1", standalone }));
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent); };
    addEventListener("beforeinstallprompt", onPrompt);
    return () => removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!show || (!ios && !deferred)) return null;
  const dismiss = () => { write("mb_install_dismissed", "1"); setShow(false); };

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 flex items-center gap-3 rounded-2xl border border-paper/10 bg-ink-2/95 p-3 text-sm backdrop-blur md:hidden">
      <p className="flex-1 text-paper/80">
        {ios ? "Add Movie Binger to your home screen: tap Share, then “Add to Home Screen”." : "Install Movie Binger for a full-screen experience."}
      </p>
      {!ios && deferred && <Button variant="primary" onClick={() => deferred.prompt().then(dismiss)}>Install</Button>}
      <button type="button" aria-label="Dismiss" onClick={dismiss} className="min-h-11 min-w-11 text-paper/50">✕</button>
    </div>
  );
}
```

In `src/app/layout.tsx`, import both components and render them right after `<BottomTabs />`:
```tsx
<InstallHint />
<RegisterServiceWorker />
```

- [ ] **Step 5: Test and check by hand**

Run: `npm run test && npm run build && npm run start`

In a second terminal:
```bash
curl -s localhost:3000/manifest.webmanifest | head -c 200
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" localhost:3000/icons/512
```
Expected: manifest JSON with `"display":"standalone"`, then `200 image/png`.

In Chrome DevTools, under Application → Manifest, the app should show as installable with no errors. Under Application → Service Workers, `sw.js` should be activated. Switch Network to Offline and reload: the "The projector's off" screen should appear.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(pwa): manifest, generated icons, service worker, offline screen, install hint

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 19: Import boundaries, frozen-path check, Playwright, and CI

**Files:**
- Modify: `eslint.config.mjs`
- Create: `scripts/check-frozen.sh`, `playwright.config.ts`, `e2e/shell.spec.ts`, `.github/workflows/ci.yml`

**Interfaces:**
- Produces:
  - An ESLint error when `src/features/<a>/**` imports from `@/features/<b>`.
  - `scripts/check-frozen.sh <base-ref>`, which exits with code 1 if the diff touches a frozen path.
  - `npm run test:e2e`, which runs the desktop, iPhone 15 and Pixel 7 projects.
  - A CI workflow with a `checks` job and a `db-e2e` job.

- [ ] **Step 1: Add the ESLint boundary rule**

Replace `eslint.config.mjs` with:
```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const FEATURES = ["tonight", "companion", "integrations", "recommender", "rooms"];

// Features talk only through @/lib/contracts (spec §4 rule 3).
const featureBoundaries = FEATURES.map((name) => ({
  files: [`src/features/${name}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        group: ["@/features/*", `!@/features/${name}`, `!@/features/${name}/**`, "**/features/*"],
        message: "Features may not import each other. Go through @/lib/contracts.",
      }],
    }],
  },
}));

const sharedMayNotImportFeatures = {
  files: ["src/lib/**/*.{ts,tsx}", "src/ui/**/*.{ts,tsx}", "src/shell/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{ group: ["@/features/*", "**/features/*"], message: "Shared code must not depend on features." }],
    }],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...featureBoundaries,
  sharedMayNotImportFeatures,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "src/lib/supabase/database.types.ts", "playwright-report/**", "test-results/**"]),
]);
```

Check that the rule fires:
```bash
mkdir -p src/features/rooms src/features/tonight
echo 'export const x = 1;' > src/features/tonight/x.ts
echo 'import { x } from "@/features/tonight/x"; export const y = x;' > src/features/rooms/y.ts
npx eslint src/features/rooms/y.ts; echo "exit=$?"
rm -rf src/features
```
Expected: an error that says "Features may not import each other", then `exit=1`.

- [ ] **Step 2: Write `scripts/check-frozen.sh`**

```bash
#!/usr/bin/env bash
# Fails if the current branch changes frozen Wave 0 paths relative to <base>.
# Usage: scripts/check-frozen.sh origin/revamp/main
set -euo pipefail
BASE="${1:?usage: check-frozen.sh <base-ref>}"
FROZEN='^(src/lib/|src/ui/|src/shell/|src/app/layout\.tsx$|src/app/globals\.css$|src/app/auth/|src/app/manifest\.ts$|src/app/icons/|src/app/apple-icon\.tsx$|src/app/offline/|src/app/dev/|src/proxy\.ts$|public/sw\.js$|supabase/|tests/contracts/|tests/fixtures/|tests/setup/|eslint\.config\.mjs$|vitest\.config\.mts$|playwright\.config\.ts$|\.github/|scripts/check-frozen\.sh$)'
CHANGED=$(git diff --name-only "$BASE"...HEAD | grep -E "$FROZEN" || true)
if [[ -n "$CHANGED" ]]; then
  echo "Frozen paths changed (file a Contract Change Request instead):"
  echo "$CHANGED"
  exit 1
fi
echo "No frozen paths changed."
```

Run: `chmod +x scripts/check-frozen.sh && scripts/check-frozen.sh HEAD`
Expected: `No frozen paths changed.`

- [ ] **Step 3: Configure Playwright** in `playwright.config.ts`

```ts
import { defineConfig, devices } from "@playwright/test";
import { execSync } from "node:child_process";

function supabaseEnv(): Record<string, string> {
  const out = execSync("supabase status -o env", { encoding: "utf8" });
  const v: Record<string, string> = {};
  for (const line of out.split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) v[m[1]] = m[2];
  }
  return {
    NEXT_PUBLIC_SUPABASE_URL: v.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: v.ANON_KEY ?? v.PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: v.SERVICE_ROLE_KEY ?? v.SECRET_KEY,
  };
}

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "pixel", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    { command: "npm run fake-tmdb", port: 4010, reuseExistingServer: !process.env.CI },
    {
      command: `npm run build && npx next start -p ${PORT}`,
      port: PORT,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ...supabaseEnv(),
        TMDB_API_KEY: "e2e",
        TMDB_BASE_URL: "http://localhost:4010/3",
        OMDB_API_KEY: "",
        APP_SECRET: process.env.APP_SECRET ?? randomBytes(32).toString("hex"),
      },
    },
  ],
});
```

- [ ] **Step 4: Write the end-to-end tests** in `e2e/shell.spec.ts`

```ts
import { expect, test } from "@playwright/test";

test("a new visitor becomes a guest and sees tonight's pick", async ({ page }) => {
  await page.goto("/");
  const marquee = page.getByRole("status").filter({ hasText: "Tonight's pick" });
  await expect(marquee).toBeVisible({ timeout: 20_000 });
  await expect(marquee.getByRole("heading", { level: 2 })).toContainText(/Fixture Film/i);
});

test("navigation adapts to the viewport", async ({ page, isMobile }) => {
  await page.goto("/library");
  const primaryNavs = page.getByRole("navigation", { name: "Primary" });
  if (isMobile) {
    await expect(primaryNavs.last()).toBeVisible();
    await expect(page.getByRole("link", { name: /Library/ }).last()).toHaveAttribute("aria-current", "page");
  } else {
    await expect(page.locator("header").getByRole("navigation", { name: "Primary" })).toBeVisible();
  }
});

test("watchlist toggle persists across reloads", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "+ Watchlist" }).first();
  await expect(toggle).toBeEnabled({ timeout: 20_000 });
  await toggle.click();
  await expect(page.getByRole("button", { name: "✓ On watchlist" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "✓ On watchlist" }).first()).toBeVisible({ timeout: 20_000 });
});

test("PWA manifest and offline page are served", async ({ request, page }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", theme_color: "#0b0a0d" });
  expect((await request.get("/icons/maskable-512")).headers()["content-type"]).toContain("image/png");
  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "The projector's off" })).toBeVisible();
});
```

Run: `npx playwright install chromium webkit && npm run test:e2e`
Expected: 4 tests pass in each of the 3 projects, 12 in total. The local Supabase stack must be running.

- [ ] **Step 5: Write the CI workflow** in `.github/workflows/ci.yml`

```yaml
name: CI
on:
  push:
    branches: [main, "revamp/**"]
  pull_request:

jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test
      - name: Frozen paths untouched (Wave 1 branches)
        if: startsWith(github.head_ref, 'revamp/w1-')
        run: scripts/check-frozen.sh origin/${{ github.base_ref }}

  db-e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - uses: supabase/setup-cli@v1
        with: { version: latest }
      - run: npm ci
      - run: supabase start
      - name: Generated types are current
        run: npm run db:types && git diff --exit-code src/lib/supabase/database.types.ts
      - run: npm run test:db
      - run: npx playwright install --with-deps chromium webkit
      - run: npm run test:e2e
        env: { CI: "1" }
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: playwright-report, path: playwright-report }
```

- [ ] **Step 6: Run everything locally**

Run: `npm run lint && npm run typecheck && npm run test && npm run test:db && npm run test:e2e`
Expected: every command passes.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: feature import boundaries, frozen-path check, Playwright e2e (desktop+mobile), CI

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 20: README, spec touch-ups, and Wave 0 exit verification

**Files:**
- Modify: `README.md` (rewrite it), `docs/superpowers/specs/2026-09-23-movie-binger-revamp-design.md` (§4 frozen list, §2 env vars, §5 room-code index note)
- Create: `docs/superpowers/wave1-contract-change-requests.md` (empty log)

- [ ] **Step 1: Rewrite the README** in the same order as `.env.example`. It should cover:
  - what the app is (one paragraph)
  - the stack
  - local setup:
    1. Docker running
    2. `npm install`
    3. `npm run db:start`
    4. `npm run db:env`, pasting the output into `.env.local` next to the TMDB and OMDB keys
    5. `supabase db reset`
    6. `npm run dev`
  - running without a TMDB key: `npm run fake-tmdb`, then `TMDB_BASE_URL=http://localhost:4010/3 npm run dev`
  - every `npm run` script, one line each
  - the Wave rules from spec §4 (ownership, frozen paths, `scripts/check-frozen.sh`, Contract Change Requests)
  - production notes:
    - set `private.app_config` values `app_url` and `cron_secret`
    - Google and Discord OAuth redirect URL: `https://<project>.supabase.co/auth/v1/callback`
    - add the deployed `/auth/callback` to the Supabase redirect allow-list

- [ ] **Step 2: Update the spec to match what was built**
- **§2 environment variables:** add `APP_SECRET`, `SUPABASE_AUTH_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_GOOGLE_SECRET`, `SUPABASE_AUTH_DISCORD_CLIENT_ID`, `SUPABASE_AUTH_DISCORD_SECRET`, `TMDB_BASE_URL` (optional, for tests), and `RECOMMENDER_MODEL`.
- **§4 frozen list:** replace it with the list from this plan's Global Constraints.
- **§5 room code index:** change it to `unique (code) where status <> 'decided'`, and note that expired rooms are removed by the hourly cleanup.
- **§6 reference-implementation table:** add that W0 also ships `LibraryActions` (watchlist only).

- [ ] **Step 3: Create the Contract Change Request log** at `docs/superpowers/wave1-contract-change-requests.md`

```markdown
# Wave 1 Contract Change Requests

Wave 1 agents append requests here (on their own branch) instead of editing frozen paths.
The Wave 2 integrator applies them on revamp/main.

| # | Feature | Frozen path | Change requested | Why | Status |
|---|---|---|---|---|---|
```

- [ ] **Step 4: Run the exit checks** (spec §10, Wave 0 exit criteria)

```bash
supabase db reset
npm run lint && npm run typecheck && npm run test && npm run test:db && npm run build && npm run test:e2e
```
Expected: every command passes. Then check a guest by hand in the real app: with the user's own `.env.local` and the real TMDB key, `npm run dev`, open `/` in a private window, and see real fallback picks.

If the user has created Google or Discord OAuth credentials, run a smoke test by hand:
- As a guest, add a film to the watchlist.
- Sign in with Google. The film should still be on the watchlist, because the identity was linked.
- Sign out, then continue as a new guest. Add a different film, then sign in with the same Google account. Both films should now be on the watchlist, because the guest was merged.

If they don't have credentials yet, record that this check was skipped in the final report.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "docs: README for the revamp, spec touch-ups, CCR log; Wave 0 complete

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After Wave 0

Once this plan's exit criteria pass, write the five Wave 1 plans, one per feature. Each plan cites the real contract files from this wave. Also write the Wave 2 integration plan:

- `docs/superpowers/plans/…-w1-tonight.md`
- `docs/superpowers/plans/…-w1-companion.md`
- `docs/superpowers/plans/…-w1-integrations.md`
- `docs/superpowers/plans/…-w1-recommender.md`
- `docs/superpowers/plans/…-w1-rooms.md`
- `docs/superpowers/plans/…-w2-integrate.md`

Each Wave 1 agent then runs its plan in its own worktree, on the branch `revamp/w1-<name>`.
