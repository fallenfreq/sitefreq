# api

The platform's server, for Cloudflare Workers, with D1 through Drizzle. It answers the API, signs
people in, serves the themes' stylesheet and hands the maintainers' docs to admins. A site's
Worker runs it with its own settings (`docs/hosting.md`, "The Worker"), and serves the site's
built pages beside it.

## Layout

- `src/`: the server, built into `dist/`.
    - `server/`: its addresses. `index.ts` is `createSiteServer`, a site's server entry, which
      sends each address to its file; any other gets the app's page.
        - `calls.ts`: `/trpc`, the API.
        - `signIn.ts`: `/auth/…`, signing in and out (`docs/auth.md`).
        - `stylesheet.ts`: `/styles/sf-system`, the themes' stylesheet.
        - `stamp.ts`: the stamp of the build the server was deployed with.
        - `maintainerDocs.ts`: `/maintainer-docs/…`, the docs only maintainers read
          (`shared/docs.ts` says which; `scripts/maintainerDocs.ts` builds them in), for admins.
    - `routes/`: the tRPC routers. `appRouter.ts` is the API the client's types come from.
    - `domain/`: the design system: themes, tokens, rules, the stylesheet and the seed.
      `domain/stylesheetBuilder.ts` (`@sitefreq/api/stylesheetBuilder`) builds the stylesheet with
      no database, so an admin's browser runs it to rebuild it after an update (T-201).
    - `auth/`, `providers/`: signing in, and the provider (Zitadel).
    - `schemas/`: the tables; `db.ts`: the database (`docs/database.md`).
    - `config/`: tRPC and the settings; `lib/`: helpers the routes share.
- `migrations/`: the platform's, generated from `src/schemas` (`docs/database.md`, "Migrations").
- `scripts/seed.mjs`: the seed's command, `sitefreq-seed`, which a site runs.
- `scripts/`: what a site runs is JavaScript (`.mjs`), which the package ships; the repo's own tools are TypeScript (`.ts`), which it doesn't (Node won't run a
  `.ts` file from an installed package).
- `scripts/migrations.mjs`: a site's migrations, the platform's and its own, as one list;
  `scripts/gatherMigrations.mjs` is `sitefreq-migrations`, which copies them into the site's
  `gathered/` for wrangler.
- `scripts/maintainerDocs.ts`: builds the maintainers' docs into `generated/`, which the server
  imports; run by the build and `pnpm dev`. Type-checked by `scripts/tsconfig.json`.
- `themes/`: the platform's theme files, and `theme.schema.json`, the published JSON Schema that
  the tests and code editors check them against.
- `scripts/themeSchema.ts`: `pnpm themes:schema`, which writes `themes/theme.schema.json` from the
  theme file schema (`src/domain/themeFile.ts`); `pnpm test` checks it's current. Type-checked by
  `scripts/tsconfig.json`.
- `test/`: the tests ("Building and checking it").

## Building and checking it

- `compile` makes the api's output: it writes `generated/`, then compiles `src/` without
  type-checking it (`tsc --build --noCheck`). The build clears the old output and runs it; the
  tests run it first, and so do the root's `seed:*` and `themes:check:*` and the client's checks
  before the site's commands, so they never read an old build. The commands themselves run
  `dist/` as the package ships it. A site's Worker bundles the server from `dist/`.
- Types: `tsconfig.check.json`. It reads `generated/`, so it needs a build first.
- Tests: `test/`. The routes' tests call them from `dist/` on the in-memory D1
  (`api/scripts/d1Memory.mjs`), so `pnpm test` runs `compile` first.

Running it and its checks, from the root: `README.md`, "Developing" and "Commands".

## Known issues

- A tRPC address with a broken escape (`/trpc/%E0%A4%A`) answers 500 and logs an error, though
  the mistake is the caller's: tRPC's `decodeURIComponent` throws.
