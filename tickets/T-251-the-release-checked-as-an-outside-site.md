---
id: T-251
name: 'The release checked as an outside site'
epic: 'Split: a release to install'
type: feature
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
related: [T-160, T-161, T-247, T-248, T-249, T-250, T-252, T-274, T-294, T-298]
---

## Who it's for and the problem

Anyone installing Sitefreq. Every check today runs inside this repo, where packages reach each other's
source and the repo's settings, so a release can pass them all and still fail to install, build or
type-check anywhere else. That's what happened when packed archives were installed outside the repo
(2026-12-26, `~/cfp-stack-parked/t160-cut/t160-outside-site.md`), and what the old plan's trial found:
a site's type check passed while the shipped type files were broken
(`~/cfp-stack-parked/platform-split-handover/x/experiment/REVIEW.md`). A broken shipped type doesn't
fail a site's check: with library type files skipped, it quietly becomes `any`, and the site's use of
it is no longer checked. The old plan asks that a site's right use type-checks, wrong use fails and no
`any` gets through (`~/cfp-stack-parked/platform-split-handover/plan.md`, "Release packaging and
public types").

## What it should do

A GitHub job installs the release the way an outside site does and uses it. The site is test-site,
the platform's own site, copied outside the workspace: no workspace links, no repo settings, docs or
lockfile. Agreed with the owner 2026-12-26 after a review checked each part against what other
projects do (`~/cfp-stack-parked/t160-cut/stage3-review.md`).

**On every push**, in the checks' one job (`.github/workflows/checks.yml`), after the packing:

1. Build and pack every published package (`pnpm sitefreq:pack`, T-247).
2. Check the archives with publint.
3. Install them into test-site's outside copy (`scripts/outside-site.mjs`), with no lockfile: what a
   new site gets that day.
4. Build test-site, type-check it, lint it.
5. Start it with an empty database set up by the shipped commands only (its `start`: migrations and
   seed), and open its first page in Chrome with a check of its own (`client/e2e/outside.spec.ts`,
   nothing faked).
6. `sitefreq-check-themes local` on what that start set up.

**Cut when it was picked up** (owner, 2026-12-27: no part without a fault it alone catches; the
plan and its review: `~/cfp-stack-parked/t251-plan.md`):

- The copy's own lockfile and the daily and before-a-release run with a fresh install: an install
  with no lockfile on every push finds newer libraries anyway, and a lockfile didn't hold
  (archives reached only through overrides made pnpm resolve everything afresh). A library release
  that breaks a site now turns the next push red, as it breaks a new site that day.
- All of the browser checks against the copy: they run on the same code inside the repo; on
  GitHub, T-274.
- attw: publint checks that the type entries exist, tsdown writes the types, and attw fails on the
  icon font's export.
- The copy's Vite dev server in Chrome: T-247 measured the built code leaves `import.meta.env` to
  the site, and little breaks if it didn't (a development-only warning and key). It couldn't work
  either: T-294.
- A second job: the steps add about three minutes to a job of two and a half.

**The type check.** test-site keeps the standard strict settings, which skip other libraries' type
files: a site can't pass with them checked, because of errors inside drizzle, tRPC, vue-router,
vue-query and Node's own type files (measured). It gains type-test files (`*.test-d.ts`, one for each of its type checks) checked against the
shipped types, as Vue checks its own (its `dts-test`):

- right use type-checks (test-site's own code already does);
- each thing a site hands the platform (each site setting, a component definition, `enumAttr`, the
  server's and the build setup's options) has a wrong use marked "an error is expected here", which
  fails the check if a type has gone loose;
- each value the platform hands back (the app from `createSiteApp`, `useSiteSettings()`, the server
  calls) is checked not to be `any`.

**Accepted limits**, so the old plan's "release blocker" closes on purpose:

- Faults inside other libraries' type files aren't ours to check.
- A shipped type file that is wrong but still resolves, as the old trial's Vue component types were
  (`GlobalComponents`), isn't caught: tried, a site still gets typed props and a wrong value is still
  refused, so there's nothing for a site to see.
- Lint doesn't guard against a leaked `any`: typescript-eslint's typed rules miss wrong inputs and
  misread Vue components (Vue's own lint settings turn them off); turning them on for the repo was
  measured at 793 findings (`~/cfp-stack-parked/t160-cut/lint-measure.md`) and isn't this ticket.

The steps are part of the checks main requires, and a release is published only from a commit they
passed (T-252).
Until Somefreq moves to a repo of its own (T-161), test-site is the only outside site.
