---
id: T-252
name: 'Publishing a release'
epic: 'Split: a release to install'
type: feature
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-161, T-163, T-204, T-244, T-247, T-250, T-251, T-295]
---

## Who it's for and the problem

Anyone installing Sitefreq, and T-163's new sites: Cloudflare's Deploy button takes a site repo with
nothing outside it, so a site gets the platform from a registry. Nothing is published today: every
package says `"private": true`, and `pnpm sitefreq:release` (`api/scripts/release.ts`) writes one
version into every package but neither builds, tags nor publishes.

## What it should do

Releases go to the public npm registry under `@sitefreq`, as Payload, Strapi, Astro and Nuxt publish
theirs (`~/cfp-stack-parked/t160-cut/research-t160.md`, "Where a release is published").

- **Which packages.** `client`, `api`, `shared`, `design-system` and `eslint-config` become public,
  each with its licence (T-244); `somefreq` and `test-site` stay private. All share one version, as
  today's release script writes it (the design system takes the spec's).
- **From GitHub, not a laptop.** A GitHub Actions workflow publishes with npm's trusted publishing:
  no long-lived token, and provenance added by itself for a public package from a public repo. It
  needs npm 11.5.1 or later and a cloud runner. pnpm's publish turns `workspace:*` into the exact
  version. It publishes the packed archives (`pnpm sitefreq:pack`, T-247): the entry points a site
  gets are each package's `publishConfig`, which pnpm's pack writes into the package. A release publishes only from a commit whose checks passed, T-251's outside-site check
  included.
- **The first time.** A trusted publisher can be set only for a package that already exists, so each
  package's first publish is by hand (or by npm's staged publishing for new packages), and a new
  trusted publisher must publish within 2 days. The owner claims the `@sitefreq` organisation on npm
  first (decided 2026-12-24). A first publish by hand is from a clean checkout of a commit on main,
  whose checks passed: a pack only builds, and checking is GitHub's (T-247).
- **The theme schema's address.** The schema has no `$id`, and Root and Dark name it relatively
  (`"$schema": "./theme.schema.json"`). From a release, both name it at the release's exact-version
  jsDelivr address, for example
  `https://cdn.jsdelivr.net/npm/@sitefreq/api@<version>/themes/theme.schema.json`, so a theme file names
  the schema it was made against, and no Sitefreq service has to run. jsDelivr keeps an exact version
  for good (decided by the owner 2026-12-24).
- **Already done for this stage:** Root and Dark say `"author": "sitefreq"`, and a changed Root or Dark
  can't go out without a new release (`api/test/releaseRecord.test.mjs`; T-204's version check).
  Publishing other authors' themes is the theme store's, a later epic.

Every step a maintainer takes for a release is written in `CONTRIBUTING.md`.
