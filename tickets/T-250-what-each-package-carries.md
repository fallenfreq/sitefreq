---
id: T-250
name: 'What each package carries'
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-163, T-166, T-247, T-251]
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
