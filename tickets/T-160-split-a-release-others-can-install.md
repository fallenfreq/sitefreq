---
id: T-160
name: 'Split, stage 3: a release others can install'
epic: 'Split: a release to install'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-26
related:
    [
        T-151,
        T-157,
        T-158,
        T-159,
        T-161,
        T-162,
        T-163,
        T-164,
        T-165,
        T-166,
        T-180,
        T-204,
        T-244,
        T-245,
        T-246,
        T-247,
        T-248,
        T-249,
        T-250,
        T-251,
        T-252,
    ]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

**Cut 2026-12-26** into T-244 to T-252 (the epic `Split: a release to install`), after checking the
plan, its experiments and a fresh install of packed archives outside the repo against the code of the
day; the evidence is in `~/cfp-stack-parked/t160-cut/`. Order: the licence (T-244); the library
patches into our code (T-245, T-246); built code, dependencies, the browser's types and each package's
contents (T-247 to T-250); the outside-site check (T-251); publishing (T-252). Changes from the plan,
owner-approved:

- The patches move into our code through the libraries' own options, rather than being carried into
  each site (2026-12-24).
- Our packages' own dependencies are pinned exactly; only the libraries a site shares are peers with
  ranges (2026-12-26).
- The independent-site check is test-site installed from packed archives outside the workspace, with
  one type-test file for right use, wrong use and no `any`; a site's type check skips other libraries'
  type files, as the standard strict settings do, and what that leaves unchecked is recorded in T-251
  as accepted (2026-12-26).
- Licences, the `@sitefreq` scope and the theme store as a later epic (2026-12-24).

Seen since the plan, to check when the stage starts:

- The icon font moved from `client/public` to `client/src/assets`, so the build may already
  give its address; the plan's gap about it may be closed.
- The platform is named Sitefreq and its packages `@sitefreq/*` (T-165); the plan's
  `@cfp/platform` was a placeholder.
- The design system's package (T-151) is one more package the release carries.
- T-166 brings forward the built site going to the site's folder, not `api/client_dist`, and
  replaces the plan's one wrapper file per address (below) with one server entry, its shape
  settled by a trial there. The platform's migrations start fresh there, so "existing
  history" below means from that one.
- The api package's published files (`files` in `api/package.json`) leave out what T-166's
  commands need outside this repo: the platform's `migrations/` and `scripts/` (`migrations.mjs`
  and `d1Memory.mjs`, which `sitefreq-migrations`, `sitefreq-seed` and the `./migrations` and
  `./d1Memory` exports load). The seed also runs the api's `compile` before reading `dist/`,
  which an installed, prebuilt package can't do. Found by T-166's review with
  `npm pack --dry-run`; check a packed package against a site outside the repo.

## Found when stage 2 was checked against the plan (2026-12-26)

- From this release on, a platform migration keeps a site's installed themes, which are on and their
  order (docs/database.md, "Migrations"); the check that holds it is T-162's.
- The plan's release blocker, a site's strict type check failing on the platform's types, is measured
  in `~/cfp-stack-parked/platform-split-handover/x/experiment/` (its results, review and declaration review);
  `~/cfp-stack-parked/platform-split-handover/x/consumer/` is a test site outside the workspace, with its lockfile and
  packed archives, to repeat it.
- Public types: check that a site's valid use type-checks, that wrong use fails, and that no `any` gets
  through, not only that it builds (`~/cfp-stack-parked/platform-split-handover/plan.md`, lines 505-509 and 525).

## The plan's part

As the owner's plan (9 November 2026) has it, written against the code of 13 October; the experiments and probes it cites are kept by the owner outside the repo, in `~/cfp-stack-parked/platform-split-handover/x/`.

### Release packaging and public types

Prebuilt packages remain the candidate. The runtime experiment
passed build, a local SQLite-backed D1 API query and Chromium editing/rendering with the platform
source unavailable. Its initial typecheck skipped library declarations. The
packaging review then reproduced a strict typecheck
failure (exit 2): the public type contract is not verified. This finding concerns the experiment,
not a demonstrated regression in the current site.

The review identified a nonexistent tRPC `RouterRecord` export and generated Vue
`GlobalComponents` constraints; Drizzle and Workers/DOM diagnostics need separate isolation.
The required resolution belongs here: separate browser/API type surfaces, correct generated
exports without duplicate hand-written contracts or suppressions, and check valid/invalid/no-any
consumer usage before considering packaging complete. Full output and reproduction remain with
the experiment. The regex alias rewrite and test-only seed/styles exports are fixture details,
not the agreed public API. The fixture did not include the full shell/router/assets or complete
registry integration; those are covered by the independent-site check below.

- Feed site component definitions through the existing registry to editor and public renderer.
  Expose only necessary startup/rendering/server entries, not a plugin framework.
- Resolve internal aliases/auto-imports in the release; include types, CSS/icons, handlers and
  migrations. Browser imports must not include server runtime code. Share the site's Vue runtime.
- Remove sibling-source/output assumptions in `client/tsconfig.app.json`, `client/vite.config.ts`
  and Pages handlers. The site assembles deployment output; `api/client_dist` can remain during
  initial extraction. Production installation must not import the `client/e2e/d1Memory.mjs` test helper.
- Carry required Vue Router/Tiptap patches and the pnpm dependency extension into the consumer;
  installing a package does not inherit workspace settings. Declare root-only dependencies,
  including `superjson`. Supply each internal package; packing does not embed workspace siblings.

Future checks: complete archives, strict public types and declared dependencies. Select public registry
publication only after the local consumer works; no parallel source-distribution mechanism
unless a demonstrated blocker requires it.

#### Package contents and site-owned files

Source mapping checked 2 November 2026 against the recorded snapshot. This describes the release
boundary; exact package count, names and exports are not final. The existing proof archives are
experimental and do not provide a complete platform startup API.

| Destination                 | Existing sources / required release contents                                                                                                                                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform client             | Shared parts of `client/src/main.ts`, `App.vue` and `router/index.ts`; editor/renderer, CMS/account views, guards, session/query services and standard components. Compile internal auto-imports and `@/` aliases inside the release.                                      |
| Platform component contract | `client/src/config/editor/editorComponents.ts`, content extensions and the existing node registry/factory. Expose the definition type and necessary creation helpers; both editor and public renderer use the composed registry. Preserve saved component UUIDs.           |
| Platform CSS/assets         | Shared `client/src/assets` styles and the Material Symbols font currently in `client/public`. Publish CSS plus referenced assets; maintain layer ordering and the same-origin `/styles/sf-system` stylesheet.                                                              |
| Platform server             | `api/src` shared API/auth/styles logic and the handlers in `api/functions_src`. Export handlers and public API types without a browser import pulling in server runtime code.                                                                                              |
| Platform install data       | Existing `api/migrations` with stable paths/history; bundled theme JSON in `themes/`; platform class-vocabulary data required by those rules. Starter activation/width defaults remain separate from theme files and apply only at initial setup.                          |
| Shared dependency           | `shared/slug.js` and its declarations, supplied as a declared dependency or packaged equivalent. No dependency on an adjacent checkout.                                                                                                                                    |
| Site                        | Entry/config, custom navbar/brand/footer, Contact and legacy redirects, optional site components, favicon/social assets, HTML entry, lockfile and deployment configuration/secrets. These import public platform exports.                                                  |
| Development/reset tooling   | Tests, preview harnesses, temporary consumers and `client/e2e/d1Memory.mjs`; destructive reset orchestration in `api/src/domain/seed.ts` and `api/scripts/seed.mjs`. Extract bundled data from the seed, but do not make reset tooling part of normal installation/update. |

Classify by use, not filename: `TiptapEditorDemo.vue` currently serves both `/editor` and
`/editor/:slug`, so the real editing behaviour belongs in the platform. Its `initialContent.html`
and `testContent.html` fixture-loading branches are not a new site's starting content. Optional
Somefreq demo links/routes can remain site composition; they do not require Maps for core startup.
Similarly, the registry includes a `TiptapTest` definition: do not remove its UUID if saved content
uses it merely because its name says Test.

#### Minimal site example — proposed exports

The example names below are illustrative public entry points, not installed or tested exports.
`@cfp/platform` is a placeholder for the coordinated release; it does not prescribe one package.
A real site's dependency manifest pins the selected release exactly and retains its lockfile.
The site chooses its own source folder layout.

```ts
// Site entry: only package imports, no ../platform/src paths.
import { createPlatformApp } from '@cfp/platform/client'
import '@cfp/platform/style.css'

createPlatformApp({ title: 'My site' }).mount('#app')
```

This requires the proposed startup entry to provide the default navbar, shared shell, single
router, registry, session/query setup and error handling. The site's HTML supplies `#app`, loads
its entry module and links `/styles/sf-system`. Omitting custom configuration does not omit the
site's own initialised database or provider settings.

For Pages, the site supplies thin routing files that re-export packaged handlers, for example:

```ts
// functions/trpc/[[trpc]].ts — illustrative export name
export { onRequest } from '@cfp/platform/pages/trpc'
```

Equivalent wrappers route `functions/auth/[action].ts` and `functions/styles/sf-system.ts` to
the corresponding packaged handlers. These paths are Pages deployment routing, not mandatory
folders for site Vue components. The site build assembles static output and Functions; the
migration configuration points to shipped migration files without changing recorded identities.
The local setup adapter supplies DB, OIDC and secret values as documented in provider setup.
No copied API implementation, source-repository aliases or reset seed is required in a consumer.

#### Specific gaps the later release must close

- The Vite build currently writes to `../api/client_dist` and touches a sibling function for
  development reload. Replace those workspace assumptions with site-owned build output.
- Pages handlers currently import `../../dist/...`; package their dependencies and expose stable
  handler entries instead of requiring that relative layout in a site.
- `material-symbols.css` refers to `/MaterialSymbolsRounded[FILL,GRAD,opsz,wght].woff2`. The site
  output must contain that packaged asset at the expected URL, or the packaged CSS must use a
  resolved asset URL. A CSS export alone is insufficient. Site favicons are not platform assets.
- The shared startup and component-consumer wiring is specified in the site-contract section,
  but has not been packaged or tested by the experiment. The example above is not proof it exists.
- Retain the patches/dependency settings and resolve the public declaration failures already
  described above. Do not copy the experiment's seed/styles test exports into the public API.

Source review found these concrete requirements; no example site was compiled in this pass.
The independent consumer checks below remain the acceptance criteria for a later implementation.

Known crossings the lint rules can't see (left by T-151, as they don't touch the design system):
the client's layout check setup (`client/e2e/globalSetup.ts`) and the component preview
(`client/preview/build.mjs`) load the API's code by file path through Vite; the client's type
settings (`client/tsconfig.app.json`) include the API's source; and a docs test
(`test/docExamples.test.mjs`) reads the client's stylesheet. When the API presents itself as a
package, these go through its exports.

Found at T-157's review: `vue`, `vue-router`, `pinia` and `@tanstack/vue-query` are direct
dependencies of both the client and Somefreq, and `client/build/sitefreq.ts` imports `vite` (a
dev dependency of the client). In the workspace each resolves to one copy; installed, they become
peer dependencies, as a Vue library and a Vite build setup declare them, so a site never gets a
second router or Pinia. Node won't run TypeScript from inside `node_modules`, so the build setup
ships as JavaScript.

Publishing other authors' themes isn't this stage's: it comes with the theme store, a later epic
(owner, 2026-12-24). There, publishing refuses a version already published with other contents, as npm
does, since the install checks only the ID and version (T-204), and flags a theme's tidiness
findings, such as a made property that styles nothing, which the install only warns of (T-180).
