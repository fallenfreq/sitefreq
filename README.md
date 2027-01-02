# Sitefreq

Sitefreq, the system my personal website, somefreq.com, runs on: pages written in a block editor
and styled by themes kept in the database. It runs on Cloudflare Workers, and began as a rework of
[mystack](https://github.com/fallenfreq/mystack). Somefreq has a repo of its own
(`fallenfreq/somefreq`) and installs the platform from npm, as any site does.

- **`client/`**: the platform's pages and editor, in Vue 3, and the build setup a site uses
  (`client/README.md`).
- **`starter/`**: what a new site starts as, put together from test-site and its own files, which
  Cloudflare's Deploy button copies (`starter/README.md`).
- **`test-site/`**: a site of the platform's own and the template a new site starts from, with a
  call and a table of its own. The browser checks run against it, and changes are tried by hand on
  its dev server; each has a database of its own. Never deployed, and the platform never imports
  it. Building a site: `docs/sites.md`.
- **`api/`**: the platform's server: the API, signing in and the themes' stylesheet, with tRPC,
  Drizzle and D1, which a site's Cloudflare Worker runs (`api/README.md`).
- **`design-system/`**: the design system's data and its validator, one package the platform
  uses only through its exports, as it will one day be its own repo (`design-system/README.md`).
- **`shared/`**: the platform's code the API and the client both use as it is
  (`shared/README.md`).
- **`eslint-config/`**: the lint settings the platform's packages and a site share
  (`eslint-config/README.md`).
- **`tsconfig/`**: the type settings the platform's packages and a site share
  (`tsconfig/README.md`).
- **`renovate/`**: the Renovate preset a site extends for its staging copy (`docs/sites.md`, "A
  staging copy").
- **`docs/`**: how things work, and where to find the rest (`docs/README.md`).

## Who it's for

Sitefreq is meant to be run the way WordPress is: most people who run a site don't write code.

- **Site owners** set up a site (with Cloudflare's Deploy button: `docs/hosting.md`, "Setting a
  site up"), pick its themes and components, write its pages in the editor,
  and update it. None of that asks them to write code.
- **Theme and component authors** make themes and components within the design system's rules.
- **Super users** write a site's own code: its own pages, server calls and tables, as Somefreq's
  map demo does.
- **Maintainers** build the platform.

A super user only adds. No core feature, and no step in setting up or updating a site, needs a
super user's knowledge or skills.

## Setting it up

1. Node 24, and pnpm through Corepack: `corepack enable` (the version is `packageManager` in
   `package.json`), then `pnpm install`.
2. The dev server's secrets: `cp test-site/.dev.vars.dev.example test-site/.dev.vars.dev`, then
   fill it in. Without them the site loads, but signing in and the signed-in API fail. What each
   one is: `docs/auth.md`, "Settings".
3. Signing in goes through Zitadel's project for development: `docs/auth.md`, "Zitadel".
4. The local database needs no step: the dev server applies the migrations (the platform's and
   test-site's) each time it starts, and the first admin to open the site sets up its design
   (docs/themes.md, "A new site's design"). After a change to `api/src/schemas`:
   `docs/database.md`, "Migrations".
5. The layout checks use the installed Chrome and Playwright's WebKit (Safari's engine):
   `pnpm --filter @sitefreq/client exec playwright install webkit`, again after updating
   Playwright.

Hosting it: `docs/hosting.md`.

## Developing

`pnpm dev` builds test-site and the platform's packages as you edit, and serves the whole site
at http://localhost:8790 through test-site's Worker (`wrangler dev`, its `dev` environment), which
reloads when either is rebuilt. Signing in is real, through the dev project, and the database and
build are its own: the browser checks' test-site, on 8789 with no sign-in settings, never meets
them, so both can run at once. After a change to `shared/package.json` or
`design-system/package.json`, restart `pnpm dev`: its site build keeps the file as it was and
fails on a new export. `pnpm dev:vite` beside it serves the pages from Vite at
http://localhost:5173, which swaps a changed component in place, and passes calls and signing in
to the dev server.

The stylesheet is stored in the database, not built for each request. Each build of the site has
its own stamp, so after a change to the code that writes it (`api/src/domain/generateCss.ts` and
`api/src/domain/css/`) the next page you open at 8790 signed in as an admin rebuilds and stores it.
The layout checks build their own from the code as it is.

## Commands

| Command                     | What it does                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                  | Build test-site and the platform as you edit; serve test-site at 8790, with sign-in                                                                                                                                      |
| `pnpm dev:vite`             | Serve test-site's pages from Vite at 5173, beside `pnpm dev`, swapping a changed component in place                                                                                                                      |
| `pnpm build`                | Build the API and test-site, no type check; GitHub's checks run it                                                                                                                                                       |
| `pnpm typecheck`            | Type-check every package whose code, or code it reads, changed since its last pass ("Checks"). Pre-commit runs it                                                                                                        |
| `pnpm test`                 | Tests: `test`, `design-system/`, `client/`, `api/` (builds the API first), `test-site/`                                                                                                                                  |
| `pnpm test:ui`              | Browser checks (Playwright): the platform's, in Chrome and WebKit, against the test site (`client/e2e`)                                                                                                                  |
| `pnpm docs:lists`           | Make the design system pages' class, token, rule and name lists from `design-system/vocabulary.ts`, `design-system/tokens.ts`, `design-system/validatorRules.ts` and `design-system/layouts.ts`                          |
| `pnpm elements:blocks`      | Make the list of which elements may hold blocks (`shared/elementsHoldingBlocks.ts`) from the editor's blocks and HTML; `pnpm test` checks it's current                                                                   |
| `pnpm properties:longhands` | Make the list of each theme property's longhands and logical groups (`api/src/domain/themePropertyLonghands.ts`) from W3C's data; `pnpm test` checks it's current                                                        |
| `pnpm themes:schema`        | Make the published JSON Schema for theme files (`api/themes/theme.schema.json`) from the theme file schema; `pnpm test` checks it's current                                                                              |
| `pnpm land`                 | Land this branch's commits on `main`, by turns, with no release; the only way onto `main` (CONTRIBUTING.md, "Pushing")                                                                                                   |
| `pnpm release`              | Release everything on `main`, its kind worked out from the commit messages (`-- --rc`: a pre-release; `-- minor`: a kind given), landed with the browser checks (CONTRIBUTING.md, "Publishing")                          |
| `pnpm sitefreq:release`     | Make a release (`major`, `minor` or `patch`, raised as far as what themes can use needs), Root's and Dark's versions and its record, `api/last-release.json`. Run by `pnpm release`, never by hand                       |
| `pnpm sitefreq:pack`        | Build and pack the published packages into `packed/`, as a site installs them; GitHub's checks run it                                                                                                                    |
| `pnpm sitefreq:publish`     | Publish each of the platform's packages whose version npm hasn't got (`--dry-run` to see which), a pre-release under npm's `rc` tag; the publish workflow runs it on each push to `main` (CONTRIBUTING.md, "Publishing") |
| `pnpm tickets`              | List the open tickets and check them (`--all`: the done ones too; `--epic Editor`: one epic's); `tickets/README.md`                                                                                                      |
| `pnpm preview:components`   | Build the component preview (`--serve`: at http://localhost:4173)                                                                                                                                                        |
| `pnpm migrate:api`          | Generate Drizzle migration files                                                                                                                                                                                         |
| `pnpm lint`                 | ESLint with auto-fix                                                                                                                                                                                                     |
| `pnpm format`               | Prettier                                                                                                                                                                                                                 |

## Checks

Each package with types has a `type-check` script, whose settings extend `@sitefreq/tsconfig`
(`tsconfig/`), the strict settings they and every site share. The client's and the sites' check
everything each time (`--force`): `vue-tsc --build`'s cache looks only at the dates of a package's
own files, so it passes a change in another package they read as source.

`pnpm typecheck` runs them through Turborepo (`turbo.jsonc`), which keeps each package's last pass on
your machine, shared by the repo's worktrees, and reuses it while no file that package reads has
changed, nor what's installed. It checks the files as they are on disk, staged or not, against the
libraries installed. It refuses to run if a package's version or dependencies, or most pnpm settings,
have changed since the last `pnpm install`, but not if only the lockfile has, so install after
pulling. A file edited during a run can leave a pass kept for what it held before the edit.
`pnpm typecheck --force` checks everything afresh, but only a pass replaces what's kept, so fix what
it finds.

Checks run at two points. On commit, the hook lints and formats the staged files and runs
`pnpm typecheck`, and a second checks the message (`CONTRIBUTING.md`, "Commits"). On every branch
pushed, GitHub Actions (`.github/workflows/checks.yml`) lints and checks formatting across the repo,
then builds, type-checks every package and runs the tests. `main` takes a commit only once they've
passed on it (`CONTRIBUTING.md`, "Pushing").

## Deploying

Nothing here deploys. A push to `main` that raises the version publishes a release
(`CONTRIBUTING.md`, "Publishing"), and each site gets it when it's updated, from its own repo
(`docs/sites.md`, "Updating Sitefreq").

## The design system

`sf-` classes say what something is (a card, a tag, a loud button) and the active theme decides
how it looks; `sl-` classes arrange things. Themes live in D1, seeded from their files in
`api/themes/` (`api/src/domain/seed.ts`), and are served as one stylesheet at `/styles/sf-system`.
The spec is `docs/design-system/README.md`. There's a light theme and a dark one.

## Licence

- **The platform and the editor** (`client/`, `api/`, `shared/`), and everything else in the repo
  not listed below: the Functional Source License 1.1, which turns into MIT two years after each
  version is released (`FSL-1.1-MIT`, `LICENSE.md`).
- **The design system's package** (`design-system/`), **the lint settings** (`eslint-config/`)
  and **the type settings** (`tsconfig/`): MIT (their `LICENSE`).
- **The spec's text** (the pages in `docs/design-system/` whose kind is `spec`): Creative Commons
  Attribution 4.0 (`CC-BY-4.0`, `docs/design-system/CC-BY-4.0.txt`).
- **Other people's files** keep their own licence: the icon font in `client/src/assets/` (Google's
  Material Symbols) is Apache 2.0, and the copies of TipTap's commands in
  `client/src/editor/extensions/blockCommands/` are MIT; each has its text beside it.
