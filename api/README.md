# api

The platform's server, for Cloudflare Workers, with D1 through Drizzle. It answers the API, signs
people in, serves the themes' stylesheet and hands the maintainers' docs to admins. A site's
Worker runs it with its own settings (`docs/hosting.md`, "The Worker"), and serves the site's
built pages beside it.

## Layout

- `src/`: the server, built into `dist/`.
    - `server/`: its addresses. `index.ts` is `createSiteServer`, a site's server entry, which
      sends each address to its file; any other gets the app's page.
        - `appPage.ts`: the app's page, and for a signed-out visitor at a public page its status,
          head and drawing made ahead of time (T-279), written by `pageDocument/` (the site's page
          with each answer's nonce, title, security policy and drawing).
        - `crawlerFiles.ts`: `/sitemap.xml` and `/robots.txt`, from what's published.
        - `calls.ts`: `/trpc`, the API.
        - `publishedPage.ts`: `/page-content/<slug>`, a published page with its content as stored,
          for the browser, put in by `storedJson.ts` without encoding it again (T-306).
        - `signIn.ts`: `/auth/…`, signing in and out (`docs/auth.md`).
        - `stylesheet.ts`: `/styles/sf-system`, the themes' stylesheet.
        - `stamp.ts`: the stamp of the build the server was deployed with.
        - `bodyContent.ts`: finds what a drawing ahead of time may not hold, with Workers' HTML
          reader.
        - `maintainerDocs.ts`: `/maintainer-docs/…`, the docs only maintainers read
          (`shared/docs.ts` says which; `scripts/maintainerDocs.ts` builds them in), for admins.
    - `routes/`: the tRPC routers. `appRouter.ts` is the API the client's types come from.
      `publicPageReads.ts` (`@sitefreq/api/publicPageReads`) defines the reads each public page
      makes once, by their cache keys, with what each returns; each side makes the calls its own
      way. `publicPageHead.ts` (`@sitefreq/api/publicPageHead`) makes a public page's head from
      them, for the server's answer and the app alike. `drawings/` lists the published pages and
      collections not drawn ahead of time for what they are now, and stores what an admin's
      browser drew (T-279). `siteData/` reads and saves the site's saved data.
    - `domain/`: the design system: themes, tokens, rules, the stylesheet and the seed.
      `domain/siteData/` is the site's saved data (docs/sites.md, "Its saved data"): `entries.ts` has
      each of the platform's entries, what it takes and what it starts with, `addedEntries.ts` what one an
      admin adds may be, and `pageUses.ts` which pages use what.
      `domain/stylesheetBuilder.ts` (`@sitefreq/api/stylesheetBuilder`) builds the stylesheet with
      no database, so an admin's browser runs it to rebuild it after an update (T-201). So do
      `drawingCut.ts` (`@sitefreq/api/drawingCut`), which cuts a drawing into its frame and part and
      joins them, and `collectionFingerprint.ts` (`@sitefreq/api/collectionFingerprint`), what a
      collection's drawing was drawn from, which the drawing realm and the server run alike.
    - `auth/`, `providers/`: signing in, and the provider (Zitadel).
    - `schemas/`: the tables; `db.ts`: the database (`docs/database.md`).
    - `config/`: tRPC and the settings; `lib/`: helpers the routes share.
    - `node/`: what runs in Node, not on Workers, so typed with Node's types
      (`tsconfig.node.json`): a site's commands (`seed.ts` is `sitefreq-seed`, `checkThemes.ts`
      `sitefreq-check-themes`, `stylesheet.ts` `sitefreq-stylesheet`, `gatherMigrations.ts`
      `sitefreq-migrations`, `deploy/` `sitefreq-deploy`, its host's part in `deploy/cloudflare.ts`;
      `wrangler.ts` and `sqlFile.ts` are what they share), and what its tests
      use: `d1Memory.ts`, a D1 database in memory, and `migrations.ts`, a site's migrations (the
      platform's and its own) as one list (`@sitefreq/api/d1Memory`, `/migrations`,
      `/themeFileBuild`).
- `bin/`: the commands' files, each loading its built code: there before any build, as pnpm links
  a command when it installs.
- `migrations/`: the platform's, generated from `src/schemas` (`docs/database.md`, "Migrations").
- `scripts/`: the repo's own tools, which Node runs as they are and the package doesn't ship.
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
  type-checking it (`tsc -p … --noCheck`), `src/node/` with Node's types, rewriting only the files
  that change, and removes what a source file since renamed or deleted was compiled to
  (`scripts/removeOldOutput.ts`). `tsc --build` would miss a change in `shared/` or
  `design-system/` and keep the old types.
- `build` clears the old output, then runs `compile`. The tests run `compile` first, and so do the
  root's `dev` and `preview:components` and the client's checks before the site's commands, so
  they never read an old build. The commands themselves run `dist/` as the package ships it. A site's Worker bundles the server from `dist/`.
- Types: `tsconfig.check.json`, and `tsconfig.node.json` for `src/node/`. They read `generated/`
  and the built types, so they need a build first.
- Tests: `test/`. The routes' tests call them from `dist/` on the in-memory D1
  (`dist/node/d1Memory.js`), so `pnpm test` runs `compile` first.

Running it and its checks, from the root: `README.md`, "Developing" and "Commands".

## Known issues

- `pnpm dev` keeps the api's old built types after a change in `shared/` or `design-system/`, until
  an api file is edited or `compile` runs, as each type check and `pnpm test` does.
- A tRPC address with a broken escape (`/trpc/%E0%A4%A`) answers 500 and logs an error, though
  the mistake is the caller's: tRPC's `decodeURIComponent` throws.
