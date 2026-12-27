---
id: T-248
name: 'What each package depends on'
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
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
- Type-only packages a shipped type file names (`@types/hast`; `@types/semver`, missing) must be
  declared, or a site's type check silently loses those types once the packages ship type files: with
  library type files skipped, an unresolved import turns into `any` with no error.
- The client declares `ast-types ^0.14.2`, but recast's trees come from 0.16.1.
- To check: whether `onlyBuiltDependencies` and `.npmrc`'s highlight.js hoist are needed by a site
  at all.

**Decided by the owner (2026-12-27):** `drizzle-orm` and `zod` are shared libraries too, declared by
the site. A site's server hands the platform its own tables, conditions and zod schemas; measured
outside the repo (`~/cfp-stack-parked/t248-shared-libs.md`), a second copy of either fails the type
check (5 and 7 errors), and a newer drizzle crashes the platform's query. drizzle takes zod as a peer,
so a second zod gives a second drizzle too. drizzle's range is its one exact version while it is a
pre-release (a newer pre-release crashed).

**Decided by the owner (2026-12-27):** `typescript` is a shared library too. tRPC and typescript-eslint
require it as a peer, and a site has its own for its type check, which reads the platform's type files;
a copy of the platform's own would be one the site's checks never use. Our packages keep it as a
development dependency at the version the repo is checked with, as with the other shared libraries.

`workspace:*` between our packages becomes the exact version when pnpm publishes. T-251's
outside-site check proves the list: an undeclared dependency fails its install or build.

**Done (2026-12-27).** Measured from the packed packages' own imports, and found by the plan and code
reviews, beyond the list above:

- The editor's libraries need `@floating-ui/dom` and `@tiptap/extension-code-block` as peers, which
  nobody declared, so a site got whatever was newest (floating-ui 1.8.1 against the repo's 1.7.4); the
  client declares both.
- The lint rule that should refuse an undeclared import counted development dependencies as declared
  everywhere, skipped type imports, and couldn't find a package that has only types (`hast`), which is
  how the client's three slipped in. In the published packages it now refuses a development dependency
  in shipped files, types included, and finds packages as TypeScript does (its resolver). It then found
  the client's `@types/hast`, now a dependency. A `scripts/` folder counts as shipped (accepted: the
  api's commands live in one).
- `@types/semver` stays development only: no shipped type file names semver.
- The api's Cloudflare and Node types are development only: ambient types can't come from a
  dependency. The Workers types, and wrangler, which the api's commands run, are the site's own
  (`docs/sites.md`).
- piniaHMR takes its tree helpers from recast, so they match the trees; it no longer rewrites quotes
  and semicolons it didn't change.
- `typescript`'s peer range is the minor version checked (`~6.0.3`): its minor versions break.
- `onlyBuiltDependencies` and the highlight.js hoist: a site needs neither (outside the repo, vue-demi's
  skipped script changes nothing, and its type check needs no hoist).

Checked outside the repo with no version pins and missing peers reported: none missing, one copy of each
shared library, TipTap 3.32.0, it builds, and its app, build setup and server type-check clean.
