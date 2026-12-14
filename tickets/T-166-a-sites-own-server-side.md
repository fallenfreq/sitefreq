---
id: T-166
name: "A site's own server calls, tables and secrets"
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-13
completed: 2026-12-14
related: [T-154, T-157, T-158, T-159, T-160, T-161, T-162, T-163, T-167, T-170, T-171, T-172]
---

A site can add pages to the platform's front end (T-154), but not to its server: the server's
calls, its tables and their migrations, and the secrets it reads are the platform's alone. The
map demo is Somefreq's, not the platform's, and is the one feature that has a server side: its
markers and tags calls, the Maps key call, the `map_markers`, `tags` and `marker_tags` tables,
and `GOOGLE_MAPS_API_KEY`. Its front end moved to Somefreq's package in T-157; these stay in the
platform's API until this ticket.

The map is a super user's work (root README, "Who it's for"): Somefreq's own code, added to the
platform. When this ticket is done, the platform holds nothing of Somefreq's, and nothing a site
owner does needs the map or its key.

## Plan, agreed with the owner 2026-12-13

Reviewed by an agent the same day; its findings were taken through with the owner one by one and
are part of the plan below. Code waits for the trial and the measurements at the end.

### What is there today

- The Pages project's root folder is `api/`. Its `functions/` (built from `functions_src/`: tRPC,
  signing in, the stylesheet, the maintainers' docs) are the server's entry points, one file per
  address.
- `api/wrangler.toml` holds the database binding and Somefreq's settings (database, address,
  sign-in project). Somefreq's settings are also in `api/package.json` (the dev server on
  `./client_dist`, `somefreq-db` in the migrate scripts), `api/scripts/seed.mjs` (`DATABASE`,
  `MENU_COLLECTIONS`, and wrangler run from `api/`), `client/build/sitefreq.ts` (the built site
  written to `api/client_dist`, and the touch of an api function for the dev reload),
  `docs/hosting.md` and `docs/database.md` (the live steps, and the map's decisions and known
  issues).
- `api/migrations/` holds every table's migrations, the map's included, made by drizzle-kit from
  `api/src/schemas/*.ts`. Wrangler applies one folder per database entry and records each
  migration by its path under that folder. The test database (`api/scripts/d1Memory.mjs`, used by
  the seed, the api tests and the browser checks) reads the same folder its own way, and
  `api/test/migrations.test.mjs` checks its files.
- Every tRPC and stylesheet request checks `GOOGLE_MAPS_API_KEY` is set (`api/src/config/envs.ts`)
  and keeps the settings in one module-wide place; a call's context has only the database and
  the session.
- The browser's call helper is typed by the platform's call list (`client/src/trpc.ts`), and
  Somefreq's map calls go through it.

### Who owns which tables and migrations

The aim is a platform a site owner runs like WordPress and never writes a migration for. So each
owner of tables migrates its own: WordPress core and its plugins, Drupal's modules, and Django's
apps (the closest match: each app's migrations in its own folder, one database, one command).
Not Payload's way, where the site holds every migration because it assumes a developer.

- **The platform** ships its migrations; a site never copies or regenerates them (T-162).
- **A site's own code** holds only its own migrations. Somefreq gets the map's, with its own
  drizzle-kit settings and folder.
- **A store component with a server side** would bring its own the same way. Direction only: the
  plan builds no component installer yet (T-159, T-160), and T-167 is undecided. This ticket only
  keeps each owner's migrations recognisable, which that would need.
- **Rules for every owner:**
    - What a site adds to a shared space carries its owner's name: Somefreq's tables are
      `somefreq_map_markers`, `somefreq_tags`, `somefreq_marker_tags`, and its calls sit under one
      `somefreq` key (`somefreq.mapMarker`). WordPress names plugin tables and REST routes after
      the plugin. So a platform update can never clash with a site's names; the platform's names
      stay as they are.
    - A site's table never links (a foreign key) into a platform table: it stores the id as a plain
      value, and its code copes with a row that's gone. D1 keeps foreign keys on inside a migration,
      so a platform rebuild of a table would delete the rows that cascade from it, and the platform
      can't set aside rows of tables it doesn't know (`docs/database.md`, "Migrations"). Drupal and
      WordPress create no foreign keys. Enforced by the platform not exporting its table
      definitions to sites; a site reads platform data through the platform's functions. The
      accepted limit: deleting a page doesn't tidy a site's rows that name it.
    - An owner's migrations change only its own tables.
- When migrations run (on update, on install, behind a button) belongs to T-162 and T-163.

**Starting fresh (owner, 2026-12-13):** no other site exists, so the platform's seven migrations
are replaced by one, made from today's platform tables without the map's, and Somefreq's first
migration creates its `somefreq_` tables. A new site gets exactly those. Live gets a new database:
both owners' migrations, then the seed, then the site pointed at it; the old database stays
untouched until the owner is happy. This also ends live's drift (`docs/database.md`,
"Decisions"). Nothing on live needs keeping (owner, 2026-12-13); signed-in people sign in again.
Each live step waits for the owner's go-ahead.

**One database, two owners:** one step gathers both owners' migrations into one folder, which
wrangler, the test database and the migrations check all read, made from one list of owners:

```text
gathered/
  <platform's migration>/migration.sql
  somefreq/<Somefreq's migration>/migration.sql
```

Each owner's stay recognisable by folder, as Django's by app. Not a second database entry with
its own `migrations_table`: the database id twice by hand, two bindings for one database at
runtime, and two commands.

### The server

- **Joined calls:** Somefreq's calls are made with the platform's tRPC setup and joined to the
  platform's with tRPC's `mergeRouters`, which refuses a repeated name ("Duplicate key …") and a
  setup with its own error formatter or transformer, so no clash check of our own. Calls made
  with a separate setup left at tRPC's defaults are joined without a word (found by the review,
  2026-12-13): an accepted limit, said in `docs/sites.md`, "Its calls", as refusing them would
  read tRPC's internal fields. The refusal fires when the server starts, so
  a Somefreq check builds the joined calls. New public exports of the api package (owner,
  2026-12-13: Claude names them, not too vague for where they're used, best practice):
  `createSiteServer(settings: SiteServerSettings)` returns the Worker (parallel to the front
  end's `createSiteApp(settings: SiteSettings)`); its `calls` setting is the site's own tRPC
  router (Somefreq's: `somefreqCalls`); the call builders keep their names (`router`,
  `publicProcedure`, `secureProcedure`, `adminProcedure`, `accountProcedure`).
- **The browser side:** the platform exports a way to make the call helper (with today's
  signing-out and 30-second limit), over any call list; Somefreq makes its own from its joined
  list's type, and the platform's components keep the platform's. Named `createSiteTrpcClient`
  (parallel to `createSiteServer`; not `createTrpcClient`, a case away from tRPC's own
  `createTRPCClient`).
- **Secrets:** the calls' context carries the request's settings (as `env`, Cloudflare's own
  name for them); the platform checks only its
  own; Somefreq's map call reads its key from the context and, without it, only the map says it
  isn't set up. So a missing key no longer stops every data call and the stylesheet, a preview
  works except the map (and signing in, as today), and a new site never hears of a Maps key.
  `.dev.vars` moves with Somefreq's deploy settings. Secrets a site owner sets without code come
  later through the same context (T-170).
- **Deploy settings:** the site's (`wrangler.toml`: database, address, sign-in project, secrets)
  are Somefreq's, and every Somefreq setting listed above leaves the platform; the seed takes its
  database from the site's settings, and the menu collections move with Somefreq's data
  (`api/sample-data/collections.sql` too, if it's Somefreq's).
- **Deploy root (owner agreed):** Cloudflare builds from Somefreq's folder, and the built site goes
  there, not `api/client_dist` (brought forward from T-160).
- **One server entry: Workers with static assets (owner, 2026-12-13, after the trial below).**
  The site's server is one entry, the platform's server with the site's calls; no SPA setting,
  so an address no file matched reaches it and gets the app's page. Cloudflare builds it from
  Somefreq's folder (Workers Builds' root directory, its monorepo setting) until Somefreq has its
  own repo (T-161). Free plan as Pages: server requests share the same 100,000 a day, pages and
  pictures free. Live moves in the new database's cut-over, each step with the owner's go-ahead.
- Why one entry, and the trial. Today a site would need a file per platform
  address (`functions/`), so a platform update adding an address (as the maintainers' docs once
  did) would need every site to add a file. Nuxt, SvelteKit and Astro write one entry instead
  (`_worker.js`, with `_routes.json` listing the server's addresses). And Cloudflare now points
  new projects with pages and server code to Workers with static assets, which has one entry by
  design and serves static files first. A throwaway site, tried both ways locally and as a
  preview deploy, checks: a new platform address working with no change to the site, pages and
  pictures served without the server, a deep link opened directly, local development, the build
  image's wrangler (3.114) taking it, and how a new site would be set up. Then one
  recommendation to the owner, before any Cloudflare change.

#### Trial, local (2026-12-13)

A throwaway site: one server entry (the platform's server with the site's calls), a page and a
picture. Wrangler 4.147 unless named. The update added an address to the platform only; the
site's files were checked unchanged (hashes).

|                                | Pages `_worker.js`                                                | Workers, no SPA setting      | Workers, SPA setting                            |
| ------------------------------ | ----------------------------------------------------------------- | ---------------------------- | ----------------------------------------------- |
| Page, picture                  | no server                                                         | no server                    | no server                                       |
| Deep link                      | no server                                                         | server answers with the page | no server                                       |
| Sign-in address (a navigation) | server                                                            | server                       | **the page, no server**                         |
| Address added by an update     | works if the build writes `_routes.json` from the platform's list | works, no list               | only if listed in the site's `run_worker_first` |
| A missing old file             | the page, 200                                                     | the page, 200 (server)       | the page, 200 (server)                          |
| Server edit in dev             | after a rebuild                                                   | live                         | live                                            |

- Wrangler 3.114 served the Pages build (the server bundled first by the site's build) the same.
- Workers also ran inside Vite's dev server with `@cloudflare/vite-plugin` 1.72.2 (Vite 8.4),
  same answers, server edits live: one dev server instead of the watch build, wrangler on 8788
  and the proxy. Pages can't use the plugin. Its 2.x no longer reads `wrangler.toml` (wants a
  `cloudflare.config.ts`).
- Cloudflare's migration page (2026-11-30) doesn't call Pages deprecated; it says Workers has
  more features (Logs, cron, rate limiting, Secrets Store, gradual deploys). Moving the domain:
  re-added to the Worker, "a possible interruption" between removing the Pages record and
  adding it. Preview builds exist on Workers, less configurable than Pages' branch controls.

#### Trial, deployed (2026-12-13, owner's go-ahead; both projects deleted after)

- Wrangler 4.147's `pages project create` makes a Worker instead ("Cloudflare Pages (now part
  of Cloudflare Workers)", "we strongly recommend using Workers instead"); an old-style Pages
  project needs `--force`.
- A Pages preview (`_worker.js`) and a Worker on workers.dev answered every address as locally.
- Workers Builds runs "the Wrangler version set in your `package.json`" (its configuration page,
  2026-12-09), so the build image's wrangler doesn't matter there. Its root directory is the
  monorepo setting; how it installs a pnpm workspace from a subfolder isn't documented: checked
  at the first real build.

**Recommendation to the owner:** Workers with static assets, no SPA setting; the platform's
server answers an address no file matched with the app's page.

### Measured before code

- The gathered folder: wrangler sees both owners' migrations, sorts the platform's first
  (numbers before letters), and the test database takes the same list.
- Somefreq's runtime use of the api package, and the build image's wrangler bundling the
  workspace's packages.

**Measured 2026-12-13:**

- Wrangler 4.147 with `migrations_pattern = "gathered/**/migration.sql"` applied today's seven
  platform migrations, then `somefreq/…` ones, to a throwaway local database, recording each by
  its path (`somefreq/<name>/migration.sql`). The order is by owner, not date: wrangler sorts
  numbered folders before named ones (`compareMigrationPaths`), so a Somefreq migration dated
  before the platform's last still ran after it. A platform migration added afterwards was
  listed as new and applied. The test database reads one level today, so it needs the same
  list; its check compares against `wrangler d1 migrations list` rather than copying the rule.
- One Worker entry importing all four of today's server files (which import the built api,
  `api/dist`, and through it `@sitefreq/shared` and `@sitefreq/design-system`) bundled with
  wrangler 4.147 and `nodejs_compat`: 268 KiB gzipped, under the free plan's 3 MB. So the
  build builds the api before Somefreq's server, as `pnpm -w run build` does today. On Workers
  the build image's wrangler isn't used (above).

Proved locally before any Cloudflare change: Somefreq's own server running the whole site,
signing in included, a fresh database built from both owners' migrations, and the browser checks
passing (until T-158 they run through Somefreq's server); then the owner changes the setting and
the first deploy is checked.

### Progress (2026-12-13, uncommitted)

- **Done, locally:** Somefreq is one Worker (`somefreq/wrangler.toml`, `somefreq/server/`) running
  `createSiteServer` from `@sitefreq/api/server`; the four Functions became `api/src/server/`.
  The site builds into `somefreq/dist`, `wrangler dev` on 8788 reloads on either build (the
  touch-a-file plugin went). The platform has one fresh migration (same schema as the seven, map
  tables aside: compared column by column); Somefreq's map tables are `somefreq_…` with their own
  first migration; `sitefreq-migrations` gathers both into `somefreq/gathered/`, and Somefreq's
  test checks the order against `wrangler d1 migrations list`. The map's calls are
  `somefreq.mapMarker.*` and `somefreq.keys.googleMapsApiKey`, reading the key from `env` in the
  context; the platform checks only `DB`. `createSiteTrpcClient<typeof somefreqCalls>()` makes
  Somefreq's browser calls (an overload names the joined type: tRPC's conditional link types
  can't be settled for a list still to be named). The seed is `sitefreq-seed`, run from the
  site's folder against the `DB` binding. Somefreq's hand-run SQL moved to `somefreq/`. Local
  database rebuilt fresh (the old one is in `~/cfp-stack-parked/local-d1-before-T-166/`).
  Checks: typecheck, `pnpm test` (Somefreq's tests included), 1358/1360 browser checks, the two
  WebKit ones a flake on rerun.
- **Since:** reviewed by an agent (no bugs; its five patches in the commit). The menu's
  collections are Somefreq's own seed (`somefreq/seed.sql`, `pnpm seed:site:local|live`), which
  the platform's seed doesn't know, so it goes by deleting the file and its two commands.
- **Live, 2026-12-14:** a new D1 database `somefreq` (both owners' migrations, the platform's
  seed, Somefreq's seed and its home page); the Worker `somefreq` deployed, then built by Workers
  Builds from `main` (root `/somefreq`; it installed the pnpm workspace from the subfolder and
  built in 39 s); secrets set (the Maps key, a new session secret, a regenerated Zitadel client
  secret); somefreq.com moved from the Pages project to the Worker (`routes` in
  `somefreq/wrangler.toml`). Checked on live: page, deep link, stylesheet, a missing old file,
  data calls, and sign-in's redirect to Zitadel. The old Pages project (builds off, no domain)
  and `somefreq-db` are kept until the owner is happy.
- **Done, 2026-12-14:** the owner signed in on live. The map loads with Google's "For
  development purposes only" overlay: billing is off on the Maps key's Google Cloud project
  (the same locally), the owner's to turn on; the app's toast that comes with it is T-172.
  Database `somefreq-db` deleted the same day (owner); the old Pages project `cfp-stack` is being
  deleted (Cloudflare needs its ~200 old deployments deleted first; if it is still listed, finish it),
  the database first saved to `~/cfp-stack-parked/live-d1-before-T-166/`.
