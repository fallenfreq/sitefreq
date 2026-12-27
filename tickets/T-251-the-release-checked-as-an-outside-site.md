---
id: T-251
name: 'The release checked as an outside site'
epic: 'Split: a release to install'
type: feature
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-161, T-247, T-248, T-249, T-250, T-252]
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

**On every push:**

1. Build and pack every published package (`pnpm sitefreq:pack`, T-247).
2. Install them into test-site's outside copy. That copy keeps a lockfile of its own; the install
   isn't frozen, so it rewrites only our archives' entries (a rebuilt archive changes its hash) and
   keeps every other version as locked.
3. Check the archives with publint and `@arethetypeswrong/cli` (`--profile esm-only`, as the
   packages are ESM only), as TanStack and others do.
4. Build test-site, type-check it, lint it.
5. Start it with an empty database set up by the shipped commands only: migrations, seed and
   `sitefreq-check-themes`.
6. Open its home page in Chrome with one browser check of the existing ones, pointed at the outside
   copy (Playwright's `webServer` runs `pnpm --filter test-site start` from the repo today).
7. Start the outside copy's Vite dev server and open its home page in Chrome: the site's development
   build is seen as one by the platform's code (T-247's check: the built code keeps `import.meta.env`
   for the site's Vite to fill in).

**Daily and before a release:** the same, with test-site's lockfile deleted first, so newer versions of
the shared libraries are found without holding up unrelated pushes (as Cargo's CI guide advises), and
all of the browser checks, not one.

**The type check.** test-site keeps the standard strict settings, which skip other libraries' type
files: a site can't pass with them checked, because of errors inside drizzle, tRPC, vue-router,
vue-query and Node's own type files (measured). It gains one type-test file checked against the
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

The job is required before main takes a commit, like today's checks (`.github/workflows/checks.yml`,
whose run is limited to 10 minutes), and a release is published only from a commit it passed (T-252).
Until Somefreq moves to a repo of its own (T-161), test-site is the only outside site.
