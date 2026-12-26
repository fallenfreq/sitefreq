---
id: T-247
name: 'Packages ship built code'
epic: 'Split: a release to install'
type: feature
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-176, T-249, T-250, T-251, T-252]
---

## Who it's for and the problem

Anyone installing Sitefreq into a site of their own. Today most packages hand out their TypeScript
source: the client's `.` is `src/index.ts` and its `./build` is `build/sitefreq.ts`; `shared` and
`design-system` export only `.ts`; the api exports built code but `./appRouter` and
`./collapseThresholdDefaults` point into `src/`. Node refuses TypeScript inside `node_modules`
(`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`), so a site outside this repo can't even load the build
setup; and a site's type check ends up checking the platform's whole source, with its settings, rather
than the types the platform offers. Measured 2026-12-26 by installing packed archives outside the repo
(`~/cfp-stack-parked/t160-cut/t160-outside-site.md`).

## What it should do

Every published package's entry points name built JavaScript and type files: the client (its
components compiled, its CSS and assets with it), its build setup, `shared`, `design-system`, and the
api's two `src/` exports. The tool is the conventional one for a Vue library, settled at the start
with a trial.

- Type files are made with full checking, not `noCheck`: the old plan's trial made them without it,
  and they referred to things the installed library didn't have
  (`~/cfp-stack-parked/platform-split-handover/x/experiment/REVIEW.md`).
- The internal `#/` imports (`client/package.json`, `imports`) are resolved in the built code and in
  the type files: nothing a site receives names a path only this repo has.
- The site's own build values still reach the platform's code. A library build fixes
  `import.meta.env` when the package is built: measured with Vite 8.0.14, `MODE` became
  `"production"` and `DEV` `false`, and setting `define` to keep them didn't help
  (`~/cfp-stack-parked/t160-cut/libenv/`). They're read in `client/src/services/announce.ts:28`
  (`DEV`), `client/src/router/index.ts:18` (`BASE_URL`, so a site served under a path of its own
  would get `/`) and, from T-176, `client/src/plugins/globalKeyPlugin.ts` (`MODE`). Likely way: the
  build setup (`sitefreq()`), which runs in the site's own Vite and knows its mode and base, passes
  them in. A check proves a site's development build is seen as one.
- Packing builds first: nothing today builds `dist/` before a pack (`pnpm sitefreq:release` writes
  versions only), so a pack can hold stale or missing code.
- The client's type settings stop reaching into the api's source (`client/tsconfig.app.json`
  includes `../api/src/**/*`): it uses the api through its exports, as a site does.

Proved by T-251's outside-site check. The browser's types without the server's are T-249; what each
package carries besides its code (scripts, migrations, docs pages, a base tsconfig) is T-250.
