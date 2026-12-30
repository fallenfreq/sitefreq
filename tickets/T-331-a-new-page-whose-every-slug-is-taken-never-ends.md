---
id: T-331
name: A new page whose every possible slug is taken never ends
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-303, T-309]
---

## Who it's for and the problem

Page builders on a site with a route that matches more than one address by its start. A new
page's slug is made from its name, with -2, -3… added while it's taken, and nothing stops the
search: when a site route claims every one (a route `/shop` with `end: false` matches `/shop-2`,
`/shopping` and `/shop/x`), a page named "Shop" looks for ever. On Cloudflare the request runs
until it's cut off, and the page isn't made. Found by T-309's checks (the test site's own `/shop`),
2026-12-30; no live site has such a route today.

## Questions when picked up

- Whether a slug a route claims by its start should be refused with the route's message (as a
  slug chosen in the slug prompt is), rather than moved on to -2.
- Or the search stops after a number of tries with a message to choose a slug.
