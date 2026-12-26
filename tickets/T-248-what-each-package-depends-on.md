---
id: T-248
name: 'What each package depends on'
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-245, T-246, T-251]
---

Inside the workspace every package finds what it uses, declared or not; a site installing the packages
gets only what each declares. Measured 2026-12-26 (`~/cfp-stack-parked/t160-cut/t160-packages.md` and
`~/cfp-stack-parked/t160-cut/t160-patches.md`), each package's dependencies are put right.

**Decided by the owner (2026-12-26):** our packages' own dependencies are pinned to exact versions,
the ones the lockfile has today; only the libraries a site shares with the platform are peer
dependencies with ranges: `vue`, `vue-router`, `pinia`, `@tanstack/vue-query` and `vite`. This is how
comparable platforms publish (Payload: 26 of 30 exact; Strapi: 65 of 66), and a site then runs the versions the
platform was checked with (a fresh install outside the repo drifted to newer TipTap, vue-router and
vue-query and gave 12 type errors; T-246's copy of TipTap's commands matches one version). A shared library a site has a second copy
of gives two routers or two stores, so it's declared once, by the site.

What's wrong today:

- The client uses `@sitefreq/api` at runtime (`enabledList`, `platformReleases`,
  `buildWarningMessage`, in `client/src/composables/useThemeCards.ts`, `client/src/services/knownReleases.ts`,
  `client/src/services/themesSaves.ts` and others) but lists it only for development. The same for
  `@trpc/server/observable` (`client/src/trpc.ts:4`).
- `vue`, `vue-router`, `pinia` and `@tanstack/vue-query` are ordinary dependencies of the client and of
  each site; `vite`, which the build setup imports, is the client's development dependency only.
- `@babel/parser` reaches recast only through `packageExtensions` (until T-245, which declares it).
- Type-only packages a shipped type file names (`@types/hast`; `@types/semver`, missing) must be
  declared, or a site's type check silently loses those types once the packages ship type files: with
  library type files skipped, an unresolved import turns into `any` with no error.
- The client declares `ast-types ^0.14.2`, but recast's trees come from 0.16.1.
- To check: whether a site's server shares `drizzle-orm` and `zod` values with the api (both are
  used by the api and by Somefreq's server); if it does, they're shared libraries too and go to the
  owner to add to the list above. And whether `onlyBuiltDependencies` and `.npmrc`'s highlight.js
  hoist are needed by a site at all.

`workspace:*` between our packages becomes the exact version when pnpm publishes. T-251's
outside-site check proves the list: an undeclared dependency fails its install or build.
