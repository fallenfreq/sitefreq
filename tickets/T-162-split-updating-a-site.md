---
id: T-162
name: 'Split, stage 5: updating a site by hand'
epic: 'Split: updating a site'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related:
    [
        T-151,
        T-158,
        T-159,
        T-160,
        T-161,
        T-163,
        T-164,
        T-165,
        T-177,
        T-181,
        T-201,
        T-204,
        T-206,
        T-224,
        T-232,
        T-299,
        T-302,
        T-303,
        T-339,
        T-342,
    ]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

Must meet the rule in the root README, "Who it's for": a site owner who doesn't write code
updates their site. The plan's update below (changing the version in the site's files,
installing, checking, rebuilding) is a developer's process, so it needs a way for them.

A new version of a theme arrives with a new ID and the same class, off; the owner moves to it by
swapping it for the old one in the list of themes that are on (T-177). Nothing swaps by itself.

The stored stylesheet was built by the old code, so an update stores the new release's as one of
its steps, with the deploy (T-201's "Accepted limits").

## Found when stage 2 was checked against the plan (2026-12-26)

- A platform migration keeps a site's installed themes, which are on and their order, from T-160 on
  (docs/database.md, "Migrations"). The check this ticket adds: each new migration run on a site with
  its own theme on, the list the same after.
  `~/cfp-stack-parked/platform-split-handover/x/theme-activation/activation-data-check.mjs` has its shape: edit a seeded
  site, copy the tables that must survive, run the change, compare.
- Out of date below: a new version of a theme no longer arrives with a new ID. A theme has one ID and a
  version per release, and the themes page offers a newer one (T-204, T-224, T-232).

## The template's own changes (owner, 2026-12-28)

An update has to bring a site what changed in the template (test-site), not only the packages. The
site's own files were copied from the template once, and a new version of the platform's packages
can't reach them. The first case is T-302's: keeping uploaded pictures needs three lines in
`wrangler.toml` (docs/hosting.md, "Pictures"), as Cloudflare gives a site only what its own file asks
for. Without them the site works, but no picture can be added from a device.

An owner who doesn't write code does it from the admin screens, as the rest of an update. To settle
when this starts:

- How an update knows what a site is missing: the template's changes since the release the site is on,
  a list each release carries, or a check of what the site has.
- What it may change by itself, and what it asks about first: the files are the site's, and may have
  been changed.
- How it writes them, as they're in the site's repo and a change there deploys.
- What's told an owner until this exists: at least, an admin screen that says what's missing and what
  it's for, as adding a picture does.

## The runtime is kept up to date too (owner, 2026-12-31)

"We should keep things updated": an update moves a site's compatibility date on as well as the
platform's packages, whenever it can. It's one of the template's own changes (above), as the date is
in the site's own `wrangler.toml`.

- It says which version of Cloudflare's runtime a site gets, and stays where it is until someone
  changes it: test-site's and Somefreq's stayed at 2024-08-29 until T-342, whose mail library wouldn't
  start on it.
- The date to move to is the template's, the one that release's checks ran on, never simply today's.
- A release that needs a newer date than a site has must not reach it before the date does, or the
  site's server doesn't start. A site that takes releases by itself (T-339) needs this most.
- The platform's own date is moved on with its other dependencies, and a release's browser checks run
  on it.

## From T-303 (2026-12-28)

A page's slug can't have an address the app's routes or the server have (`server/appAddresses.ts`).
A release that adds one could take a page's address: the update check lists the made pages whose
address the new release's routes take, with the address, before the admin goes ahead (owner: the
check when a page gets an address and this one cover the platform's side).

## The plan's part

From T-206: before any update, the admin sees the warnings the new release's build would add to
the themes that are on, with any newer release of those themes, installed or coming with the
update, and the choice to stop; no new warnings, no notice. It's a command today; the main way will be the admin screens, as in
WordPress (owner, 2026-12-20). The build already runs in the admin's browser, so the update screen
can run the new release's build there; how it gets that code is this ticket's to settle. The
platform's new theme releases aren't installed by the update: the themes page offers them, and installs one
when it's published (T-232). From T-206 too: the admin screens show a build's full list of warnings, grouped by
theme (built in T-232, on each theme's card).

As the owner's plan (9 November 2026) has it, written against the code of 13 October; the experiments and probes it cites are kept by the owner outside the repo.

### Manual platform package updates

Updates are initiated by the site owner. The platform does not update itself, push changes into
sites or require an updater service. The owner:

1. Changes the pinned platform package version(s) and updates the site's dependency lockfile.
2. Installs dependencies, checks types/tests and rebuilds using the site's existing code/config.
3. Applies any supplied database migrations and imports newly bundled themes as instructed by
   that release, in the order required by its code/schema changes.
4. Deploys the rebuilt site to their existing hosting account.

The update changes platform code, not ownership. Site navigation, routes, components, assets,
configuration, provider resources and secrets remain site-owned. Database migrations must retain
content, installed themes/edits, collapse widths and activation/order. Newly supplied themes are
installed inactive. Existing theme IDs are preserved; retrying must not duplicate or overwrite
items. The reset seed is never an update step.

#### Release requirements relevant to separation

Ship the release's migrations and theme assets with the package(s), using the existing migration
history and stable paths; sites must not generate independent migrations from platform schemas.
State migration/deployment ordering in release instructions. Changes required by new code normally
precede deployment only when the running code remains compatible; a particular incompatible
change needs its own transition plan. Package update and database migration are separate actions.

The source snapshot confirms that the root build does not apply migrations; `api/package.json`
runs Wrangler migrations separately. Its build uses `--noCheck`, so passing a build does not
replace the strict type checks in the packaging section. `api/wrangler.toml` records
`migrations/*/migration.sql`; preserve these paths and recorded migration identities.
`docs/database.md` describes migration ordering, and `docs/hosting.md` records that existing
Somefreq Git pushes deploy without waiting for checks. Future site deployment instructions must
put checks before publishing; no change to the current production workflow is part of this plan.

If a migration or deployment fails, stop and inspect what completed before retrying. Wrangler
rolls back the failed migration, not earlier successful migrations. A code rollback is not a
restoration of database contents; restoring an old database can discard later site edits. This
requires accurate release instructions, not an automatic rollback system.
[Migration behaviour](https://developers.cloudflare.com/d1/wrangler-commands/),
[migration layout/history](https://developers.cloudflare.com/d1/reference/migrations/),
[database restore behaviour](https://developers.cloudflare.com/d1/reference/time-travel/).

**Future verification:** update a populated independent site to a newer package release containing
a compatible migration and a new theme. Confirm content, site code/config, edited themes, widths
and activation/order are retained; the new theme is inactive. Repeat without duplicates. This
package-update path has not been tested end to end.
