---
id: T-232
name: "A page to manage a site's themes"
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-24
completed:
related: [T-159, T-162, T-163, T-177, T-180, T-181, T-201, T-204, T-206, T-224]
---

## Who it's for and the problem

A site's admin. Part of the MVP (owner, 2026-12-24). Nothing in the app shows a site's themes or changes
which are on: `setEnabledThemes`, which writes that list, is called by the reset seed alone, which
deletes every theme first. So a site can't turn Dark off, or move to the newer Root an update brings.
Somefreq uses `pnpm seed:live` after each release that changes Root or Dark, which a site with themes of
its own can't do.

## What it should do

One admin page listing the site's themes, each with its version and whether it's on. From what's agreed
for the MVP (T-159's "Complete-theme import: one transaction" and its table of actions; T-177):

- **Turn a theme on or off**, and choose their order: the first is the main theme. The last one that's
  on can't be turned off.
- **Switch to a newer version** when an update brings one. Never by itself (T-204, owner).
- **Go back** to the version before, while it's installed.
- **See a change before visitors do**, then publish it (T-201).
- **Delete** a theme, or an old version, that's off.
- **The warnings** each theme's build gives, in full (T-162): today a notice shows the first alone.

Each change is one design save: the list and the stylesheet built from it. The list is held to every
check `setEnabledThemes` makes today.

Not here: editing a theme (the theme editor), and a store of themes.

## To settle

- **Installing a theme from a file** on this page: in the MVP, or later? T-180's check is ready for it.
- **Where the page sits** among the admin pages, which are to be redesigned (a ticket of its own).

On switching, from the review of T-181's first plan (2026-12-24), which held it:

- **When a shipped release is installed.** Agreed in T-206 and T-181: on the first admin visit after a
  deploy, off; left out until this page is built (owner, 2026-12-24). Installing it when it's switched to instead saves about 16,500 of the free plan's
  100,000 daily rows a Root, and a copy of each release nobody used. Root's and Dark's files come
  with the app's code, so it can be offered with nothing stored. Lost: a child theme that needs the
  new Root is refused until the admin switches. T-162, T-163, T-204, T-206 and T-224 say the first
  way too.
- **Root and Dark go together** when both are on, as Dark's range may need the new Root (Dark 1.0.1
  works with Root ^2.131.1). Each is replaced in its place, and only where it's on: a site that
  took Dark off doesn't get it back.
- **A site's own theme built on Root, whose range leaves the new Root out** (its next major): turned
  off with a warning, or the switch refused naming it? T-204 lets a publish do the first for a fork's
  children.
- **A new Root whose class another theme that's on has.**
- **After a rollback of Sitefreq**, T-206 promises advice to switch to the theme's older release: the
  same way back.
- **Whether a notice says a newer version is there**, or only this page does.

As Shopify does it: an update that removes or narrows nothing replaces the theme in place, if the
merchant hasn't changed its files; any other is added as an unpublished copy to review and publish.
