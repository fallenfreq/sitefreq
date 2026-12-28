---
id: T-161
name: 'Split, stage 4: Somefreq as an outside site'
epic: 'Split: Somefreq as an outside site'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-28
related:
    [
        T-151,
        T-157,
        T-158,
        T-159,
        T-160,
        T-162,
        T-163,
        T-164,
        T-165,
        T-229,
        T-251,
        T-252,
        T-298,
        T-299,
    ]
---

One stage of the platform split. The stages, in order: the site apart from the platform (T-165,
then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq
as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on
its own comes later (T-164).

## Who it's for and the problem

The owner, and every site after: Somefreq lives inside the platform's repo and takes the platform
from the folder beside it, so nothing proves a site can install a release from the registry, build
on Cloudflare's own build from a repo of its own, and be updated by hand (T-162's practice). T-251
already installs the packed archives into an outside copy of test-site on every push; what's left
that only this stage catches: an install from the registry, Cloudflare's build of a standalone
repo, and a real site to update. Real Zitadel sign-in is already Somefreq's on live.

Agreed for this stage: this repo, with its history, stays the platform's, renamed Sitefreq in
stage 1 (T-165). Somefreq moves to a new small repo, starting from its own package (T-157), and
installs the platform as any site would. The tickets move to the repo their code is in at the same
time. Cut 2026-12-27, straight after T-252 publishes (`~/cfp-stack-parked/t252-t161-plan.md`);
questioned again 2026-12-28 against a copy of Somefreq installing 0.1.0 from npm (owner agreed).

## What it should do

- **A new repo** of Somefreq's folder (`git filter-repo --subdirectory-filter somefreq` keeps its
  history), public as Sitefreq's is (owner, 2026-12-28): a ruleset on a private repo needs a paid
  GitHub plan, and Somefreq's code is already public in Sitefreq's history.
- **A site's type check doesn't check declarations.** Outside the repo, Somefreq's type check fails:
  its settings say `composite`, which makes TypeScript check every type could be written out for
  other code, and its calls' types come from tRPC, which the platform installs for itself. A site is
  an app nobody imports, so Somefreq and test-site (the sites' template) drop `composite`, as
  create-vue's starter has none; their checks still catch errors. test-site had no calls of its
  own, so the outside-site check (T-251) never met it; this stage gives it one, and a table.
- **First, a platform release (0.1.1) whose client is built for production (T-298).** 0.1.0's
  client was compiled with Vue's development template compiler, so components with a comment beside
  their template's top element drop what a parent passes them in a site's build (25 places, buttons'
  clicks among them). Three of Somefreq's browser checks failed on 0.1.0; all pass on the fix.
- **Its dependencies** name the published version instead of `workspace:*`; it uses the current
  pnpm, as a new site would. It lists `concurrently`, which its `dev` uses. Its build scripts (esbuild's, vue-demi's, workerd's) are approved with
  `allowBuilds` in pnpm-workspace.yaml (pnpm 11 removed `onlyBuiltDependencies` and stopped reading
  package.json's `pnpm` field; an unapproved build script fails the install). Nothing about pnpm's
  one-day wait: with exact versions pnpm installs a release the day it's out and records it in
  `minimumReleaseAgeExclude` itself (tried with 0.1.0 at 7 hours old, pnpm 12.31).
- **Its own checks:** GitHub's (lint, type check, build, tests) and a ruleset on main, as here; its
  browser checks start a server of their own, built as a deployed site runs (no live reload, a
  local database of their own). Checks run on GitHub, never in Cloudflare's build (T-229).
- **Its deploy:** the Worker's Workers Builds connection moves to the new repo (root directory `/`,
  build `pnpm build`, Node version, watch paths); its name, database, domain and secrets stay.
- **This repo:** the root scripts that name Somefreq (`dev`, `build`, `test`, `test:ui`, the
  migrations, the seed, the themes check) move to test-site or go; the dev server becomes
  test-site's. Docs that say a push to main deploys (CLAUDE.md, the checks workflow's comment,
  docs/hosting.md, CONTRIBUTING.md's "Pushing") change, and each mention of Somefreq is sorted.
- **Somefreq's tickets** move with it: its only one, on loading Google Maps, as the new repo's
  first issue; the pastel theme's ticket stays here (owner).

Not supported: Somefreq run on this machine against a platform not yet released. Platform work is
tried on test-site; Somefreq takes releases.

## For the owner to rule

- Trying changes on live after the move: ruled (owner, 2026-12-28) as pre-releases Somefreq takes,
  not raised main versions (T-299).
