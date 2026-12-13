---
id: T-166
name: "A site's own server calls, tables and secrets"
epic: 'Split: site from platform'
type: chore
state: started
priority:
created: 2026-12-13
completed:
related: [T-154, T-157, T-158, T-159, T-160, T-162, T-163, T-167, T-170]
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
  platform's with tRPC's `mergeRouters`, which refuses a repeated name ("Duplicate key …") and
  differing set-ups, so no clash check of our own. The refusal fires when the server starts, so
  a Somefreq check builds the joined calls. New public exports of the api package, their names to
  the owner first.
- **The browser side:** the platform exports a way to make the call helper (with today's
  signing-out and 30-second limit), over any call list; Somefreq makes its own from its joined
  list's type, and the platform's components keep the platform's. Its name to the owner first.
- **Secrets:** the calls' context carries the request's settings; the platform checks only its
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
- **One server entry: not settled; a trial first.** Today a site would need a file per platform
  address (`functions/`), so a platform update adding an address (as the maintainers' docs once
  did) would need every site to add a file. Nuxt, SvelteKit and Astro write one entry instead
  (`_worker.js`, with `_routes.json` listing the server's addresses). And Cloudflare now points
  new projects with pages and server code to Workers with static assets, which has one entry by
  design and serves static files first. A throwaway site, tried both ways locally and as a
  preview deploy, checks: a new platform address working with no change to the site, pages and
  pictures served without the server, a deep link opened directly, local development, the build
  image's wrangler (3.114) taking it, and how a new site would be set up. Then one
  recommendation to the owner, before any Cloudflare change.

### Measured before code

- The gathered folder: wrangler sees both owners' migrations, sorts the platform's first
  (numbers before letters), and the test database takes the same list.
- Somefreq's runtime use of the api package, and the build image's wrangler bundling the
  workspace's packages.

Proved locally before any Cloudflare change: Somefreq's own server running the whole site,
signing in included, a fresh database built from both owners' migrations, and the browser checks
passing (until T-158 they run through Somefreq's server); then the owner changes the setting and
the first deploy is checked.
