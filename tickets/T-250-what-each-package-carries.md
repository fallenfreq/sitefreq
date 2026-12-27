---
id: T-250
name: 'What each package carries'
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
related: [T-160, T-163, T-166, T-247, T-248, T-251, T-290, T-292]
---

Packed today (`npm pack --dry-run`, 2026-12-26, `~/cfp-stack-parked/t160-cut/t160-packages.md`), the
packages leave out files a site needs, and take in files it doesn't. Each package's `files` and
exports are put right, and its commands run without this repo.

- **The api's commands.** `files` (`dist`, `generated`, `src`, `themes`) leaves out `scripts/`
  (`migrations.mjs`, `d1Memory.mjs`, `d1Memory.d.mts`, `themeTables.mjs`, `themeFileBuild.mjs`), which
  its three commands and its `./migrations`, `./d1Memory` and `./themeFileBuild` exports load, and
  `migrations/`, which `scripts/migrations.mjs` reads. `sitefreq-seed` and `sitefreq-check-themes` also
  run `pnpm run compile` in the api's folder (`api/scripts/seed.mjs:61`,
  `api/scripts/checkThemes.mjs:44`), which needs its tsconfig and the repo's `docs/`: installed, they
  use the built code shipped.
- **The build's docs pages.** The build setup reads the repo's `docs/`
  (`docs(fromHere('../../docs'))`, `client/build/sitefreq.ts:136`), which no package carries: the
  pages it serves go in the client's package.
- **The client without its tests.** It had no `files`, so its pack held everything: `e2e/`, `test/`,
  `preview/`, the Playwright and type settings (297 files, 4.99 MB). Since T-247 its `files` are
  `dist` and `public` (80 files): what else it carries is this ticket's.
- **The design system without its tests.** Done by T-247: its pack holds only `dist`, and the two
  test helpers (`./validator/test/checkExample`, `./validator/test/readCssExample`), which only this
  repo's `test/docExamples.test.mjs` uses, aren't among the packed package's exports
  (`publishConfig`); the repo's own exports keep them for that test.
- **Type settings for a site.** Every site's tsconfig extends this repo's `../tsconfig.base.json`
  (`somefreq/tsconfig.app.json:2` and the others), which a site outside the repo doesn't have. The
  base settings a site builds on ship in a package; its export's name goes to the owner first.
- **Other people's licences.** The client's built code holds the icon font (Apache 2.0) and the
  copies of TipTap's commands (MIT, `client/src/editor/extensions/blockCommands/`), whose licences
  ask for their text to go with every copy: both texts ship in the client's package.
- **The shared lint settings** (`eslint-config`) ship as a package of their own; every site's lint
  builds on them (`test-site/eslint.config.js`).

The reset seed is a command a site runs (`sitefreq-seed`, which test-site's `start` runs, since T-166),
where the old plan kept reset tools out of installing; whether a new site's setup uses it is T-163's.
T-251's outside-site check proves the contents: it runs every command, the theme check included.

## Done (2026-12-27)

Plan, its review and the proof: `~/cfp-stack-parked/t250-plan.md`.

- **The api** ships `scripts/*.mjs` and `scripts/*.d.mts` (a script a site runs is JavaScript, as
  Node won't run a `.ts` file from an installed package; the repo's own tools are TypeScript and
  stay out), and only each migration's `migration.sql` (drizzle-kit's snapshots are for making the
  next migration here). Their types are T-292's (owner, 2026-12-27): no types written by hand
  beside the code, and `d1Memory.d.mts`'s had drifted. `src/` stays: the built code's source maps name it.
- **The commands never build the api**; they run the built code, as a package's command runs what
  was built. In this repo what runs them builds it first, so they never read an old build: the
  root's `seed:*` and `themes:check:*`, and the client's browser checks before test-site's `start`.
- **The public docs are built into the client's package** by the plugin the build setup runs on
  the source, as its `?raw` files are: the package holds no docs folder, and an installed site's
  build reads none. The maintainers' docs were in the api's already; the two sets don't overlap.
- **`dist/licenses/`** in the client's package holds the icon font's Apache text, TipTap's MIT
  text and, as the spec's pages are now in its code, the CC BY 4.0 text.
- **`@sitefreq/tsconfig`** (name: owner, 2026-12-27), a package of its own beside
  `@sitefreq/eslint-config`, as Turborepo lays them out and as `@vue/tsconfig` ships: the root's
  base moved into it, and the platform's packages and the sites all extend it, so they build on one
  file. It can't be an export of the client: the api, shared and the design system don't depend on
  the client. The sites and the client declare `@tsconfig/node20` and `@types/node` themselves,
  which only the root did.
- **Node 24 or later** (`engines`) in the published packages with code, the version they're
  checked with (T-248's rule for ranges); the seed's Node SQLite needs 22.13 at least.
- **The editor's test pages stay in the client for now** (owner, 2026-12-27): moving them to
  test-site changes how the browser checks open them, which is T-290.
- The shared lint settings and the design system needed nothing more.
