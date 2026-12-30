---
id: T-331
name: A new page whose every possible slug is taken never ends
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-30
completed: 2026-12-30
related: [T-303, T-309]
---

## Who it's for and the problem

Page builders on a site with a route that matches more than one address by its start. A new
page's slug is made from its name, with -2, -3… added while it's taken, and nothing stops the
search: when a site route claims every one (a route `/shop` with `end: false` matches `/shop-2`,
`/shopping` and `/shop/x`), a page named "Shop" looks for ever. On Cloudflare the request runs
until it's cut off, and the page isn't made. Found by T-309's checks (the test site's own `/shop`),
2026-12-30; no live site has such a route today.

## What was built (2026-12-30)

With T-309, at the owner's ask. The search ends: a round of 50 numbers all taken by an address
rule is taken to mean that rule claims every number, and the page isn't made: "Every
address made from this name is taken: choose another name", which the editor shows as the save's
refusal. A route of one address (`/blog`) still leaves the next number (`blog-2`).

## Live

Live on Somefreq as Sitefreq 0.7.2 (2026-12-30).
