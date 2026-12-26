---
id: T-238
name: "Setting a site's theme"
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-182, T-192, T-232]
---

## Who it's for and the problem

A site's admin with a theme built on another, as Somefreq's Lilac is built on Root. Turning it on on the
themes page only makes it available: it shows where its class is, and only a dark mode switch given it puts it
on the page.
It can't be the main theme either, as a theme built on another needs that one first. So Lilac can be added
and turned on, and the site looks as it did.

## What it should do

- **An admin sets the site's theme on the themes page** (owner, 2026-12-26): the one every page wears. It's
  a change like the others there: theirs alone until it's published.
- **The dark mode switch is hidden where the site's theme isn't one of its two** (owner, 2026-12-26), and the
  page then doesn't go dark for a device that asks for it. So Somefreq in Lilac has no switch, with no
  setting for that, until Lilac has a dark version for its switch to change to (T-182).

## To settle

- What happens when the theme that's set is turned off.
- Which of the switch's two a visitor starts with when the site's theme is the dark one.
- How the page knows the site's theme before the app starts, beside what the browser remembers (T-182). The
  stylesheet already says which themes are on.
