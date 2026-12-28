---
id: T-252
name: 'Publishing a release'
epic: 'Split: a release to install'
type: feature
state: done
priority:
created: 2026-12-26
completed: 2026-12-28
related: [T-160, T-161, T-163, T-204, T-244, T-247, T-250, T-251, T-295]
---

## Who it's for and the problem

Anyone installing Sitefreq, and T-163's new sites: Cloudflare's Deploy button takes a site repo with
nothing outside it, so a site gets the platform from a registry. Nothing is published today: every
package says `"private": true`, and `pnpm sitefreq:release` (`api/scripts/release.ts`) writes one
version into every package but neither builds, tags nor publishes.

## What it should do

Releases go to the public npm registry under `@sitefreq`, as Payload, Strapi, Astro and Nuxt publish
theirs (`~/cfp-stack-parked/t160-cut/research-t160.md`, "Where a release is published"). Cut against
T-161 and T-163 (2026-12-27): publishing has no user until a site lives outside this repo, so it goes
straight before T-161 (`~/cfp-stack-parked/t252-t161-plan.md`).

- **Which packages.** `client`, `api`, `shared`, `design-system`, `eslint-config` and `tsconfig`
  become public, each with its licence (T-244); `somefreq` and `test-site` stay private. All share
  one version, as today's release script writes it; the design system takes the spec's (T-295), so a
  release that leaves the spec as it was has that version on npm already, and it isn't published
  again. Each has `repository` (url exactly `git+https://github.com/fallenfreq/sitefreq.git`, and its
  `directory`), which trusted publishing needs, and `publishConfig.access: public`, as a scoped
  package is otherwise restricted.
- **From GitHub, not a laptop.** A GitHub Actions workflow publishes a release from main with npm's trusted
  publishing: no long-lived token, and provenance added by itself for a public package from a public
  repo. It needs `permissions: id-token: write`, npm 11.5.1 or later (pnpm's publish calls npm), and
  a `concurrency` group so two publishes never overlap. It publishes with pnpm's own recursive
  publish, which skips a version npm has and goes in dependency order; it packs as
  `pnpm sitefreq:pack` does (T-247), the same files at the same commit as T-251 checked, turning
  `workspace:*` into the exact version and writing each package's `publishConfig` in. It publishes only from a commit whose checks
  passed, T-251's outside-site check included: main's ruleset is the gate. Each trusted publisher is
  set to allow `npm publish` itself: one made after 3 September 2026 allows only staged publishing (an
  approval for each package each release) unless ticked.
- **The first time, in one sequence.** A trusted publisher can be set only for a package that exists,
  and one that doesn't publish within 2 days expires (the workflow can be on main before then, as
  only a release runs it). So: the owner claims the `@sitefreq` organisation on npm; the first release is
  published by hand from a clean checkout of a main commit whose checks passed (it has no
  provenance); the six trusted publishers are set; the same day, a patch release is pushed and the
  workflow publishes it, its only real test.
- **Only a release publishes**: the workflow runs when the platform's version changes, so a run,
  and any run of it again after a failure, publishes the release's own commit.
- **Already done for this stage:** Root and Dark say `"author": "sitefreq"`, and a changed Root or Dark
  can't go out without a new release (`api/test/releaseRecord.test.mjs`; T-204's version check).
  Publishing other authors' themes is the theme store's, a later epic.

Every step a maintainer takes for a release is written in `CONTRIBUTING.md`.

## Cut

- **The theme schema's jsDelivr address** (decided 2026-12-24; owner agreed the cut 2026-12-27): no
  theme file needs it yet, as `$schema` is never stored, Root and Dark name the schema beside them in
  the installed package, and a site's theme names it in its `node_modules`. It's the theme store's,
  once themes travel outside a package; jsDelivr serves any exact version later, so nothing is lost.
- **Git tags:** provenance already ties each version to its commit.
