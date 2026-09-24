# Movie Binger Revamp — Design Spec

- **Date:** 2026-09-23
- **Status:** Draft, awaiting user review
- **Audience:** the user plus friends, and a portfolio showcase

## 1. Goal

Turn the current single-page prototype (mood → TMDB discover → carousel) into a complete movie app with five capabilities:

1. **A cinematic experience.** The visual design is the product's identity.
2. **Smarter recommendations.** Candidates are generated from TMDB and re-ranked by an LLM against the user's taste, with a "why this fits you" explanation for each pick.
3. **A personal watch companion.** Watchlist, diary, half-star ratings, stats.
4. **Integrations.** Two-way Trakt and Simkl sync, and Letterboxd import, auto-sync and export.
5. **Group movie night.** Rooms where friends join by code, swipe privately, see a match reveal, and vote if needed.

The work is split so that one agent builds the shared foundation (Wave 0), then five agents build features in parallel (Wave 1), then everything is integrated (Wave 2).

### Out of scope

- TV shows. The app is movies only; TV items from Trakt/Simkl are ignored on import.
- Writing to Letterboxd. There is no public API, and we will not automate the user's login.
- The 3D scene from an earlier prototype.
- Native mobile apps. The product is a mobile-first installable web app (PWA), see §3a. Wrapping it with Capacitor for the app stores is a possible later step and nothing here prevents it.
- Social feeds and following other users.
- Push notifications, including web push. Possible follow-up after launch.

## 2. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4, with design tokens as CSS variables |
| Database, auth, realtime | Supabase (Postgres + Auth + Realtime + RLS + `pg_cron`) |
| Auth providers | Google, Discord, and anonymous sign-in (guests) |
| LLM | Claude through `@anthropic-ai/sdk`, model `claude-opus-5` |
| Movie data | TMDB (primary), OMDB (Rotten Tomatoes score only) |
| Tests | Vitest (unit and contract tests), Supabase local (RLS and trigger tests), Playwright (end-to-end) |
| Hosting | Vercel and Supabase, both on free tiers |

**Environment variables:**
- `TMDB_API_KEY`, `OMDB_API_KEY`
- `TMDB_BASE_URL` (optional, for tests)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `APP_SECRET`
- `SUPABASE_AUTH_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_GOOGLE_SECRET`
- `SUPABASE_AUTH_DISCORD_CLIENT_ID`, `SUPABASE_AUTH_DISCORD_SECRET`
- `ANTHROPIC_API_KEY`, `RECOMMENDER_MODEL`
- `TRAKT_CLIENT_ID`, `TRAKT_CLIENT_SECRET`
- `SIMKL_CLIENT_ID`, `SIMKL_CLIENT_SECRET`
- `CRON_SECRET`
- `TOKEN_ENCRYPTION_KEY`

## 3. Visual design system

**The core idea:** use the calm "Midnight Projection" style as the base, and switch to the loud "Neon Marquee" style only for big moments.

### Base style: Midnight Projection

- **Background:** near-black (`#0b0a0d`).
- **Light:** a warm projector beam comes from the top of the screen (a conic gradient), with a subtle animated film-grain overlay and a vignette at the edges.
- **Colour:** a single amber accent (`#d9b27c`) and warm off-white text (`#f3e9da`).
- **Type:** Fraunces (serif) for display text such as film titles; Inter for UI text.
- **Motion:** slow and deliberate. Easing is 400–700 ms, and every animation respects `prefers-reduced-motion`.

### 3a. Mobile-first and PWA

**Why a PWA:** friends join rooms from a link with nothing to install, and the app still installs to the home screen and runs full-screen like a native app.

**Layout**
- Every screen is designed at 390 px wide first, then scaled up to desktop.
- **Navigation:** a bottom tab bar on mobile (Tonight, Library, Rooms, Settings), and a top navigation bar at `md` widths and above.
- **Touch targets:** at least 44 px.
- **Swiping** (in Rooms and for Tonight's alternates):
  - uses pointer events with velocity-based flicks and a spring-back animation
  - uses `touch-action: pan-y` so a sideways swipe doesn't scroll the page
  - calls `navigator.vibrate` for light haptic feedback where the browser supports it
- `Sheet` opens as a bottom sheet with a drag handle on mobile.

**PWA basics** (built in Wave 0)
- **App manifest:** `app/manifest.ts` sets the name, `display: standalone`, `theme_color` and `background_color` to `#0b0a0d`, and maskable 192 px and 512 px icons.
- **iOS:** an Apple touch icon, a status bar style of `black-translucent`, and safe-area insets (`env(safe-area-inset-*)`) on the shell, tab bar and full-screen marquee.
- **Service worker:** caches the app shell and fonts. When there's no network, it shows an in-theme "The projector's off — you're offline" screen. It never caches API responses or Supabase traffic.
- **Install prompt:** a quiet "Add to home screen" hint appears after the second visit. On iOS it shows instructions, since iOS has no automatic install prompt.
- `viewport-fit=cover`, and 100dvh-based heights so layouts don't jump when the mobile browser bar shows and hides.

### Big moments: Neon Marquee

This style appears **only** in these places:
- the reveal of tonight's pick
- the room lobby code
- the "IT'S A MATCH" screen and the winner of a final vote
- the "import complete" message

It consists of a bulb-border frame, Bebas Neue type in neon gold (`#ffcf6b`) with red/orange glow shadows, and a red label colour (`#ff5a4f`). If it appears anywhere else, it stops feeling special.

### Components in `src/ui/`

These are frozen after Wave 0; feature agents use them but do not change them.

| Component | Purpose |
|---|---|
| `tokens.css` | Colours, fonts, spacing, radii, shadows, motion durations |
| `Atmosphere` | The beam, grain and vignette layers. Takes an `intensity` prop so the beam can brighten during reveals. |
| `Button` | Variants: `primary` (amber), `ghost`, `danger` |
| `Chip` | Selectable pill, used for moods and filters |
| `Poster` | TMDB image with sizes, a blur-up placeholder, and an optional RT badge |
| `MovieCard` | Poster, title, year and runtime, and an action slot |
| `StarRating` | Half steps from 0.5 to 5, keyboard accessible, with a separate heart toggle |
| `Sheet` | Bottom sheet on mobile, side panel on desktop |
| `Toast` | In-theme error and success messages |
| `Marquee` | Props: `label`, `title`, `subtitle`, `animateIn`, `celebrate` (bulb chase + confetti) |
| `ProviderList` | Streaming provider logos, grouped by stream / rent / buy |
| `EmptyState`, `Skeleton` | Empty and loading states |

## 4. Architecture and ownership

```
src/
  app/
    layout.tsx, (shell)/…            W0   root layout, nav, Atmosphere, auth provider
    page.tsx                         W1-tonight
    library/**                       W1-companion
    settings/connections/**          W1-integrations
    room/new, room/[code]/**         W1-rooms
    auth/**                          W0
    api/tonight/**                   W1-tonight
    api/library/**                   W1-companion
    api/integrations/**              W1-integrations   (OAuth callbacks, sync, cron)
    api/recommend/**                 W1-recommender
    api/rooms/**                     W1-rooms
  features/{tonight,companion,integrations,recommender,rooms}/   one owner each
  ui/                                W0, frozen
  lib/
    supabase/{server,browser,admin}.ts, database.types.ts        W0, frozen
    tmdb/, omdb/, movies/            W0, frozen   (typed clients + cached lookup)
    contracts/                       W0, frozen   (shared types and interfaces, §6)
    errors.ts                        W0, frozen   (ApiError and route helper)
supabase/migrations/                 W0, frozen   (the full schema, §5)
tests/contracts/                     W0           (tests every implementation must pass)
```

### Rules for parallel agents

1. An agent writes only inside its own `features/<name>/`, its own `app/` routes and its own `app/api/<name>/` folder.
2. Frozen paths are read-only in Wave 1:
   - `src/lib/**`, `src/ui/**`, `src/shell/**`
   - `src/app/layout.tsx`, `src/app/globals.css`, `src/app/auth/**`, `src/app/manifest.ts`, `src/app/icons/**`, `src/app/apple-icon.tsx`, `src/app/offline/**`, `src/app/dev/**`
   - `src/proxy.ts`, `public/sw.js`
   - `supabase/**`, `tests/contracts/**`, `tests/fixtures/**`, `tests/setup/**`
   - `eslint.config.mjs`, `vitest.config.mts`, `playwright.config.ts`, `.github/**`, `scripts/check-frozen.sh`

   If an agent needs a change there, it writes a **Contract Change Request** in its final report instead of editing the file. The Wave 2 integrator applies these requests.
3. Features talk to each other only through `lib/contracts`. Importing directly from another feature's folder is not allowed, and an ESLint `no-restricted-imports` rule, added in Wave 0, enforces this.
4. Each agent works in its own git worktree on the branch `revamp/w1-<name>`. It merges to `revamp/main` only after its own tests and the contract tests pass.

## 5. Data model

Wave 0 creates everything below in a single set of migrations. RLS is enabled on every table. Unless a table says otherwise, a user can read and write only the rows where `user_id = auth.uid()`.

```sql
-- identity
profiles(id uuid pk references auth.users, display_name text, avatar_url text,
         region text not null default 'US', is_guest bool not null default false,
         letterboxd_username text, created_at timestamptz default now())

-- shared movie cache: everyone can read it, only the service role can write it
movies(tmdb_id int pk, imdb_id text, title text not null, year int, runtime int,
       overview text, genres jsonb, keywords jsonb, directors jsonb, top_cast jsonb,
       poster_path text, backdrop_path text, trailer_key text, rt_score text,
       providers jsonb,                       -- { "US": [{name, logoPath, type}] }
       details_fetched_at timestamptz, providers_fetched_at timestamptz)

-- companion
ratings(user_id uuid, tmdb_id int, rating numeric(2,1) not null
          check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
        liked bool not null default false, source sync_source not null default 'app',
        updated_at timestamptz not null default now(), primary key (user_id, tmdb_id))
watches(id uuid pk, user_id uuid, tmdb_id int, watched_at date not null,
        source sync_source not null default 'app', external_id text,
        unique (user_id, source, external_id))
watchlist(user_id uuid, tmdb_id int, added_at timestamptz default now(),
          source sync_source not null default 'app', primary key (user_id, tmdb_id))
recommendations(id uuid pk, user_id uuid, tmdb_id int, reason text, context jsonb,
                feedback rec_feedback null, created_at timestamptz default now())

-- integrations: only the service role can access these (no client policies)
connections(user_id uuid, provider sync_source check (provider <> 'app'),
            access_token text, refresh_token text,   -- encrypted with TOKEN_ENCRYPTION_KEY
            expires_at timestamptz, external_username text, last_synced_at timestamptz,
            status connection_status not null default 'active',
            primary key (user_id, provider))
sync_outbox(id uuid pk, user_id uuid, provider sync_source, action outbox_action,
            payload jsonb, attempts int default 0, status outbox_status default 'pending',
            next_attempt_at timestamptz default now(), last_error text)

-- rooms
rooms(id uuid pk, code char(4) not null, host_id uuid not null, settings jsonb not null,
      status room_status not null default 'lobby', winner_tmdb_id int,
      created_at timestamptz default now(), expires_at timestamptz default now() + interval '24 hours')
      -- unique (code) where status <> 'decided'; expired rooms are removed by the hourly cleanup job, not this index
room_members(room_id uuid, user_id uuid, nickname text not null,
             joined_at timestamptz default now(), primary key (room_id, user_id))
room_deck(room_id uuid, position int, tmdb_id int, reason text, primary key (room_id, position))
room_swipes(room_id uuid, user_id uuid, tmdb_id int, yes bool not null,
            primary key (room_id, user_id, tmdb_id))
room_votes(room_id uuid, user_id uuid, tmdb_id int, primary key (room_id, user_id))

-- enums
sync_source        = 'app' | 'trakt' | 'simkl' | 'letterboxd'
rec_feedback       = 'saved' | 'dismissed' | 'watched'
connection_status  = 'active' | 'needs_reauth' | 'disconnected'
outbox_action      = 'rating_set' | 'rating_removed' | 'watched' | 'watchlist_add' | 'watchlist_remove'
outbox_status      = 'pending' | 'done' | 'failed'
room_status        = 'lobby' | 'swiping' | 'voting' | 'decided'
```

### Room security

- **Visibility:** a member can read the `rooms`, `room_members` and `room_deck` rows for rooms they belong to.
- **Swipes are private:** a member can insert and read *only their own* `room_swipes` rows.
- **Match detection:** a `security definer` trigger on `room_swipes` insert checks whether every current member has swiped yes on the same film. If so, it sets `rooms.status = 'decided'` and `winner_tmdb_id`.
- **Progress without revealing votes:** an RPC, `room_progress(room_id)`, returns swipe *counts* for each member, never the yes/no values.
- **Realtime:** the publication includes only `rooms` and `room_members`.
- **Final vote:** when the deck runs out, an RPC, `room_start_vote(room_id)`, moves the room to `voting` and returns the top 3 films by yes-count. A trigger on `room_votes` decides the winner once every member has voted, or when the host calls `room_close_vote`. Ties go to the film with the higher yes-count, then the earliest deck position.

### Scheduled jobs (`pg_cron`)

Each job calls a Next.js route with `Authorization: Bearer $CRON_SECRET`.

| Schedule | Route | Purpose |
|---|---|---|
| Every 6 h | `/api/integrations/cron/sync` | Import from Trakt, Simkl and Letterboxd RSS |
| Every 5 min | `/api/integrations/cron/outbox` | Push queued changes to Trakt and Simkl |
| Hourly | *(SQL only)* | Delete expired rooms |

## 6. Contracts (`src/lib/contracts/`)

Wave 0 freezes these types and interfaces, and writes contract tests against them.

```ts
// movies.ts
export type Movie = {
  tmdbId: number; imdbId?: string; title: string; year?: number; runtime?: number;
  overview?: string; genres: string[]; keywords: string[]; directors: string[]; topCast: string[];
  posterPath?: string; backdropPath?: string; trailerKey?: string; rtScore?: string;
  providers: WatchProvider[];              // already filtered to the user's region
};
export type WatchProvider = { name: string; logoPath: string; type: 'stream' | 'rent' | 'buy' };
// lib/movies (W0) exports: getMovie(tmdbId, region), getMovies(ids, region)
// Both read the cache first, fetch from TMDB/OMDB on a miss or when stale, and write back to the cache.

// taste.ts
export type TasteProfile = {
  userId: string;
  ratedCount: number;
  topGenres: Array<{ name: string; weight: number }>;    // weight in the range -1..1
  topKeywords: Array<{ name: string; weight: number }>;
  topPeople: Array<{ name: string; weight: number }>;
  loved: number[];        // tmdbIds rated >= 4.5 or liked, most recent first, max 25
  disliked: number[];     // rated <= 2, max 25
  watched: Set<number>;   // every film the user has watched, from any source
};
export type GetTasteProfile = (userId: string) => Promise<TasteProfile>;

// recommend.ts
export type Mood = 'chill' | 'intense' | 'funny' | 'emotional' | 'surprise';
export type RecommendRequest = {
  userIds: string[];              // 1 for a solo pick, N for a room
  mood?: Mood; vibeText?: string; // at least one of the two is required
  runtime?: 'short' | 'long';     // short means ≤105 min, long means ≥120 min
  decade?: number;                // e.g. 1990
  seedTmdbId?: number;
  streamableOnly?: boolean; region: string;
  excludeIds?: number[]; count: number;
};
export type Recommendation = { movie: Movie; reason: string; source: 'llm' | 'fallback' };
export type Recommend = (req: RecommendRequest) => Promise<Recommendation[]>;

// sync.ts
export type SyncProviderId = 'trakt' | 'simkl';
export interface SyncProvider {
  id: SyncProviderId;
  authorizeUrl(state: string): string;
  exchangeCode(code: string): Promise<TokenSet>;
  refresh(tokens: TokenSet): Promise<TokenSet>;
  importAll(ctx: SyncContext, since?: Date): Promise<ImportResult>;
  push(ctx: SyncContext, item: OutboxItem): Promise<void>;   // throws RetryableError or FatalError
}
export type ImportResult = { ratings: number; watches: number; watchlist: number; unmatched: UnmatchedItem[] };

// events.ts: how companion notifies integrations without importing it
export type LibraryEvent =
  | { type: 'rating_set'; userId: string; tmdbId: number; rating: number; liked: boolean }
  | { type: 'rating_removed'; userId: string; tmdbId: number }
  | { type: 'watched'; userId: string; tmdbId: number; watchedAt: string }
  | { type: 'watchlist_add' | 'watchlist_remove'; userId: string; tmdbId: number };
export type EmitLibraryEvent = (e: LibraryEvent, source: SyncSource) => Promise<void>;
```

### Wave 0 reference implementations

These let every Wave 1 agent run the app end to end from day one.

| Interface | What Wave 0 ships | Replaced by |
|---|---|---|
| `getTasteProfile` | A basic version that aggregates `ratings` joined with `movies` | W1-companion |
| `recommend` | Today's mood → genre TMDB discover logic, ported and typed, with `source: 'fallback'` | W1-recommender |
| `emitLibraryEvent` | Inserts one `sync_outbox` row for each *active* connection whose provider ≠ `source` | Final as written |
| `LibraryActions` | A placeholder component covering watchlist add/remove only | W1-companion |

The companion feature calls `emitLibraryEvent`; the integrations feature consumes the outbox. `lib/contracts/registry.ts` wires each interface to its current implementation. During Wave 1, an agent points the registry at its own implementation only on its local branch, for testing, and records the swap as a Contract Change Request. The Wave 2 integrator applies the swaps on `revamp/main`.

### Rating conversion

Ratings are converted in `lib/contracts/ratings.ts`, which is unit-tested:
- **Trakt and Simkl** (1–10) → `n / 2`.
- **App → Trakt and Simkl:** `round(r * 2)`, with a minimum of 1.
- **Letterboxd** uses the same 0.5–5 scale, so values map directly.

## 7. Features

### 7.1 Tonight (W1-tonight)

- **Route:** `/` (the home screen).
- **Inputs:**
  - mood chips, or a free-text vibe box ("cozy heist, nothing too long")
  - runtime, decade, "only what I can stream" toggle, and an optional seed film (TMDB search typeahead)
- **Reveal:**
  - While `recommend({count: 6})` runs, the `Atmosphere` beam sweeps across the screen.
  - The first result is shown inside a `Marquee` with the `animateIn` prop, which then settles into a pick card.
  - The other 5 appear in a quieter "alternates" row below.
- **Pick card:**
  - poster, title, year, runtime, RT score and providers
  - the `reason` line
  - buttons: trailer (in a `Sheet`), ★ rate, + watchlist, "not tonight"
  - "Not tonight" sets `recommendations.feedback = 'dismissed'` and promotes the next alternate.
- **Logging:** every recommendation that is shown is written to `recommendations`.
- **Signed-out visitors:** they are signed in anonymously on first load, so every feature works immediately.

### 7.2 Companion (W1-companion)

- **Route:** `/library`, with four tabs:
  - **Watchlist:** sort by date added or runtime; filter to "streamable now"
  - **Diary:** grouped by month; rewatches are shown
  - **Ratings:** grid view, filterable by star value
  - **Stats:** films and hours watched per year, top genres and directors, rating distribution
- **Actions available anywhere a film appears:** rate, like, mark watched (with a date), add to or remove from the watchlist. These are exposed as Server Actions in `features/companion/actions.ts`, and Tonight and Rooms pages may use them through a thin exported client component, `<LibraryActions tmdbId>`.
  - *This is the one cross-feature UI export. Wave 0 ships a placeholder `<LibraryActions>` in `lib/contracts/components.ts` that has only a watchlist button writing directly to the database. Tonight and Rooms import it from there. Companion's real component is swapped in during Wave 2, so the no-cross-import rule still holds.*
- **Side effect:** every write calls `emitLibraryEvent(e, 'app')`.
- **Taste profile (full implementation):**
  - **Weight per rating:** `(rating - 3) / 2`, so a 5★ counts as +1 and a 1★ as −1. A like adds +0.25.
  - **Recency:** each weight decays with a half-life of 2 years.
  - **Aggregation:** weights are summed per genre, keyword and person, then normalised.
  - **Caching:** results are cached in memory per user for 10 minutes, and the cache is cleared on any write.

### 7.3 Integrations (W1-integrations)

- **Route:** `/settings/connections`, with one card per service.

**Trakt and Simkl**
- **Connecting:** OAuth, then an immediate `importAll` with a progress bar, then a `Marquee` showing "Imported N films".
- **Background sync:**
  - Every 6 hours, `importAll(since = last_synced_at)` runs.
  - A "Sync now" button runs the same thing on demand.
  - The outbox worker runs every 5 minutes.
- **Conflicts:**
  - The newer `updated_at` wins.
  - Imported rows keep their original `source`.
  - The outbox never pushes an event back to the provider it came from.
- **Retries:**
  - The outbox retries with exponential backoff (1 m, 5 m, 30 m, 2 h, 6 h, 12 h, 24 h, 24 h), up to 8 attempts, then marks the item `failed`.
  - The settings page shows failed items with a "Retry" button.

**Letterboxd**
- **Import:**
  - The user uploads their export zip, which is parsed on the server: `ratings.csv`, `diary.csv`, `watchlist.csv` and `likes/films.csv`.
  - Films are matched to TMDB by title and year. If there is no exact match, we try year ± 1.
  - Films that still can't be matched are listed so the user can match them by hand.
- **Auto-sync:**
  - The user can save their `letterboxd_username`.
  - The cron job reads `https://letterboxd.com/<user>/rss/`, which contains the `tmdb:movieId` and `letterboxd:memberRating` fields.
  - New diary entries become `watches` rows (with `external_id` set to the RSS guid) and `ratings` rows.
- **Export:**
  - `/api/integrations/letterboxd/export?scope=recommendations|watchlist` returns a CSV in Letterboxd's list-import format (`tmdbID,Title,Year`).
  - Every movie card also links to `https://letterboxd.com/tmdb/<id>`.
- **Security:** tokens are encrypted with AES-GCM using `TOKEN_ENCRYPTION_KEY` and never sent to the client.

### 7.4 Recommender (W1-recommender)

The recommender is the full implementation of `recommend()`.

**1. Build candidates** (no LLM)
- Gather up to about 60 films from these sources:
  - TMDB discover (mood → genres, plus filters)
  - `/movie/{id}/recommendations` and `/movie/{id}/similar` for up to 5 of the user's `loved` films, plus the seed film if one was given
  - trending this week
- Remove duplicates.
- Remove anything that is watched, dismissed or disliked, was recommended to the user in the last 30 days, or is in `excludeIds`.
- Apply the runtime, decade, region and streaming filters using `lib/movies`.

**2. Re-rank with Claude**
- One `messages.create` call with model `claude-opus-5`, effort `medium`, and adaptive thinking.
- **Output:** structured JSON, `{ picks: [{ tmdbId, reason }] }`, validated against a schema.
- **Prompt layout:**
  - The system prompt is fixed and cached.
  - The user message contains the compact taste profile (top 10 of each category, plus titles of loved and disliked films), the vibe text or mood, and the candidate list (`id | title (year) | genres | top keywords | one-line overview`).
- **What the prompt asks for:** each `reason` must refer to the user's own films or tastes, in 20 words or fewer, with no spoilers.
- **Refusal handling:** server-side fallbacks with `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`).
- **Timeout:** 8 seconds.
- **Validation:**
  - Returned IDs that are not in the candidate set are dropped.
  - If fewer than `count` picks come back, the rest are filled from the fallback scorer.

**3. Fallback scorer**
- Scores each film by how well its genres, keywords and people match the taste profile, plus a small boost for TMDB rating and popularity.
- Reasons are templated, for example "Matches your love of <top genre>".
- Results have `source: 'fallback'`.

**Groups** (more than one entry in `userIds`)
- The member profiles are merged by averaging their weights.
- Anything that *any* member has watched or rated 2★ or lower is excluded.
- The prompt asks for picks that bridge everyone's tastes, and each reason names what makes the film work for the group.

**Cost:** roughly 6k input and 1k output tokens per call, which is about 5–6¢. The model can be set with `RECOMMENDER_MODEL`, which defaults to `claude-opus-5`.

**Eval:** `features/recommender/eval/` holds about 10 fixture profiles, with assertions (no watched films, no disliked genres at the top, the reason mentions the user's taste) and a script to run them by hand. It is not run in CI.

### 7.5 Rooms (W1-rooms)

**Creating and joining**
- `/room/new`: the host chooses mood, runtime, decade and "streamable only". This creates a room with a random 4-letter code; the letters exclude ambiguous characters.
- `/room/[code]` is the lobby. Joining is instant:
  - Anyone without a session is signed in anonymously.
  - The person picks a nickname, and a `room_members` row is inserted.
- The lobby shows a `Marquee` with the code, a QR code for the join URL, and the member list via realtime.
- The host presses **Start**, which triggers `api/rooms/start`:
  - It calls `recommend({ userIds: members, count: 20 })`.
  - It writes the results to `room_deck` and sets the status to `swiping`.

**Swiping**
- Cards can be swiped, dragged, or moved with the arrow keys, or answered with yes/no buttons.
- The screen shows progress for every member using `room_progress`, as counts only.
- When the match trigger fires, the realtime update on `rooms` sends every client to the full-screen `Marquee celebrate` "IT'S A MATCH" screen, which shows the trailer, providers, and a "We're watching it" button.

**No match**
- When every member has finished the deck, `room_start_vote` puts the top 3 films on screen.
- Each person taps one. The winner gets the same celebration screen.

**Afterwards**
- "We're watching it" logs a watch for each signed-in member through `emitLibraryEvent`.
- Guests are prompted to "Save this to your library — sign up". Supabase's anonymous → permanent account linking keeps their user ID.

**Host handling**
- If the host leaves (no presence for 60 seconds), the member who joined earliest becomes host.
- Rooms expire after 24 hours.

## 8. Error handling

- **One API error shape.** `lib/errors.ts` defines `ApiError(code, message, status)` and a `route()` wrapper. Every route returns `{ error: { code, message } }` on failure. The UI shows errors only through `Toast`, `Sheet` or `EmptyState`.
- **Movie data (`lib/movies`):**
  - TMDB 429 and 5xx responses are retried with backoff 3 times.
  - When a fetch fails, a stale cached value is served if one exists.
  - OMDB failures are not errors; the Rotten Tomatoes score is simply left out.
- **Integration tokens:** if a token refresh fails, the connection is set to `needs_reauth` and a banner appears in the app shell.
- **Integration imports:** each import is idempotent (external IDs and upserts), so it can be safely resumed or re-run.
- **Recommender:** a Claude error, timeout or refusal after fallbacks means the fallback scorer answers instead. The user never sees a recommender error unless TMDB itself is down.
- **Rooms and realtime:** swipes and votes are ordinary database writes, so they work while realtime is disconnected. When the client reconnects, it re-reads the room state. If realtime stays down, the client polls `rooms` every 5 seconds.

## 9. Testing

| Layer | What | Where / when |
|---|---|---|
| Unit | Rating conversions, Letterboxd CSV/RSS parsers, taste math, candidate filters, fallback scorer, outbox backoff, room-code generator | Vitest, CI |
| Database | Migrations apply cleanly; RLS (user B cannot read A's ratings or connections; a member cannot read another member's swipes); match trigger; vote tiebreak; `room_progress` never leaks yes/no | Supabase local + Vitest, CI |
| Contract | `tests/contracts/*` run against the implementation registered for each interface | CI, required to merge into `revamp/main` |
| Integration | Trakt and Simkl import and push against recorded HTTP fixtures | CI |
| End-to-end | Guest → tonight pick → rate → appears in library; two-browser room: create → join → swipe → match. Both flows run in the desktop and mobile viewport projects. A Lighthouse PWA installability check runs on the build. | Playwright, CI on `revamp/main` |
| Recommender eval | Fixture profiles and assertions | Run by hand only (costs money) |
| Manual | Real Trakt, Simkl and Letterboxd accounts smoke checklist | Before demoing |

## 10. Delivery waves

**Wave 0 — Foundation** (one agent, sequential; on branch `revamp/main`)
1. Restructure the repository to match the layout in §4:
   - Delete `CozyCarousel` and the old `page.tsx` monolith, keeping their logic as a reference.
   - Delete `dev.log` from the repository.
2. Supabase: initialise the project, add all migrations from §5, generate types, create the server, browser and admin clients, and add auth (Google, Discord, anonymous) with the `/auth` routes.
3. `lib/tmdb`, `lib/omdb` and `lib/movies` with the cache; `lib/errors`.
4. `lib/contracts` with every type from §6, the reference implementations, `registry.ts`, and `tests/contracts/`.
5. The design system in `src/ui/` from §3, plus a `/dev/ui` page that shows every component.
6. The app shell: root layout, `Atmosphere`, navigation, and a sign-in sheet. Add stub pages for every Wave 1 route, each rendering an `EmptyState` titled "Coming soon".
7. PWA basics and the mobile shell from §3a: manifest, icons, service worker, offline screen, safe areas, and the bottom tab bar.
8. Tooling: Vitest, Playwright (with a mobile viewport project: iPhone 15 and Pixel 7), the ESLint import boundary rule, CI on GitHub Actions, and `.env.example`.

**Exit criteria:** `npm run build`, lint, unit tests, contract tests and database tests all pass. A guest can load `/` and get fallback picks.

**Wave 1 — Features** (five agents in parallel, one worktree each): `tonight`, `companion`, `integrations`, `recommender`, `rooms`.

**Each agent's exit criteria:**
- Its feature works end to end on local Supabase.
- Its unit tests and the contract tests pass.
- Its final report lists any Contract Change Requests.

**Wave 2 — Integrate** (one agent)
1. Merge the branches and apply the Contract Change Requests.
2. Swap the real implementations into the registry.
3. Run the full test suite and both end-to-end flows.
4. Do a code review pass, then a demo polish pass (seed data for the portfolio demo, README, screenshots).

## 11. Risks and open items

| Risk / item | Status |
|---|---|
| Letterboxd RSS format or access could change | It's an optional feature, and the parser is isolated so it can be fixed in one place. |
| TMDB rate limits during candidate building (about 60 details fetches per call) | Mitigated by the movie cache; the first call for a cold cache is slower. |
| Simkl API scopes for movies-only sync | Must be verified against the current Simkl docs when W1-integrations starts. |
| Supabase anonymous → permanent linking, when the permanent identity already exists | Merge policy: keep the permanent account and move the guest's rows over, or drop duplicates. W0 implements this in the auth callback. |
| LLM cost if the app is shared widely | A per-user limit of 60 recommend calls per day. After that, requests go to the fallback scorer. |
