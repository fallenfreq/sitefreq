---
id: T-304
name: "The menu and the site's title are set without code"
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-163, T-279]
---

## Who it's for and the problem

Site owners who don't write code. The menu and the site's title are in the site's code (its
`navigation` and `title` settings), so an owner can publish a page but can't put it in the menu, or
name their own site. The root README, "Who it's for", says no part of running a site needs code.

The owner's plan of November 2026 left both in code for the MVP (T-163). Raised again for the MVP on
2026-12-28.

## What it should do

An admin sets the site's title and its menu in the admin pages. A site whose code sets its own
`navigation`, as Somefreq's does, keeps it.

T-279 reads the title from the site's code to draw pages, so this comes after it.

## Questions when picked up

- Whether the footer and the logo belong here too.
- Whether a menu holds only pages and collections, or any address.
