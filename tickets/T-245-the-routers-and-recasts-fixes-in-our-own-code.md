---
id: T-245
name: "The router's and recast's fixes in our own code"
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-160, T-246, T-248]
---

Two of the fixes the platform needs live in `pnpm-workspace.yaml`: the vue-router patch and the
`packageExtensions` entry giving recast `@babel/parser`. Neither reaches a site: pnpm applies them
only from the root of the project that installs, so a site installing Sitefreq gets plain
vue-router and a recast that can't load its parser. The owner ruled out waiting for upstream fixes
(2026-12-24); both move into our code through the libraries' own options. The third patch,
TipTap's, is T-246.

**vue-router: numbering `#` entries** (vuejs/router#1314). `createRouter` takes any history object
(`client/src/router/index.ts:18`). A wrapper round `createWebHistory`, about 30 lines in a new
`client/src/router/` file, listens for popstate in the capture phase, before vue-router does. On an
entry with no state it builds the numbered state the patch builds, writes it with
`history.replaceState`, stops the event and sends one carrying the new state; `destroy` removes the
listener. Copying vue-router's whole web history instead would lose `invalidateScrollPositions`,
which it doesn't export.

- Tried on plain vue-router 5.4.0 in Chrome and WebKit: a jump of three steps back from the editor
  goes −3 and lands on `/about`, as with the patch (plain: −1).
- One difference: on the `#` step itself the wrapper reports a step of +1 where the patch reports 0,
  so a refusing guard also saves the scroll position of the page left. Sitefreq's guard lets a `#` on
  the same page through, so read from the code only: check it.
- The check: `client/e2e/app.spec.ts:1243`, run against plain vue-router.

**recast: its parser.** `client/plugins/piniaHMR.ts` uses `recast/parsers/typescript.js`, which loads
`@babel/parser` without declaring it, and fails as soon as it's imported, so a site's `vite dev` and
`vite build` would both crash. recast's `parser` option takes any object with `parse`: the plugin
imports `@babel/parser` itself and passes it with the same options, `tokens: true` included (about
15 lines), and the client declares `@babel/parser` (T-248). Tried: with no Babel recast could
reach, its own parser threw "Install @babel/parser…", ours parsed and printed a store.

Then the patch and the `packageExtensions` entry come out of `pnpm-workspace.yaml`, and the checks
pass without them. Evidence: `~/cfp-stack-parked/t160-cut/t160-patches.md` and its trials in
`~/cfp-stack-parked/t160-cut/patches-trial/`.
