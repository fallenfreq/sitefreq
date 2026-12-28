---
id: T-298
name: 'The published client is built for production'
epic: 'Split: Somefreq as an outside site'
type: bug
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-161, T-247, T-251]
---

## Who it's for and the problem

Every site that installs the client from npm. 0.1.0's client was compiled with Vue's development
template compiler: Vue's compiler takes its development build unless `NODE_ENV` is `production`,
which Vite sets on a build and tsdown doesn't (`isProduction` on the Vue plugin doesn't change it).
That compiler keeps template comments, so each place where a comment sits beside a template's top
element (25 in 0.1.0: SfButton, SfSwitch, SfMenuItem and AdminList among them) is drawn as a
fragment. Vue's production runtime drops what a parent passes to a fragment: a button's click,
class and `aria-*`, the dark mode switch's name, popover and anchor. Only Vite's serve mode hides
it (its development runtime unwraps the fragment); a site's `dev`, which builds, its build and
live show it. In this repo sites compile the client's source with their own Vite, so neither live
nor the repo's checks met it. Found by T-161's copy of Somefreq
installing 0.1.0: three of its browser checks failed, all passed with the client built for
production.

## What it should do

- The client's build sets `NODE_ENV=production` for tsdown, in its build script, which a pack and
  the publish workflow both run; never for a whole job, where `pnpm install` would skip
  development dependencies.
- The outside-site check, the one check that runs the packed code, finds the dark mode switch by
  its name. Accepted limit: it guards the build only while a component it draws starts its
  template with a comment, as SfSwitch does; any check a person could make needs some such
  component.
- Released as 0.1.1. After it, 0.1.0 deprecated on npm (owner's go-ahead).

## Done, 2026-12-28

Live in 0.1.1 (3a4b0a07, published with provenance; the design system stays 0.1.0). Somefreq
copied outside the repo and installed from npm with pnpm 12: its type check and all 11 browser
checks pass, against 3 failing on 0.1.0. The client's 0.1.0 is deprecated on npm, pointing to
0.1.1; only a broken or unsafe version is deprecated, never one only superseded (owner).
