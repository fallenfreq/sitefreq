---
id: T-302
name: Add a picture from your own device
epic: Editor
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-163, T-305, T-310]
---

## Who it's for and the problem

Anyone who writes pages. The only way to put a picture on a page is to type its web address, from
the slash menu or the toolbar. A picture on your computer or phone can't be added: there's no
choosing a file, no dragging one in, and nowhere for the site to keep it. For the MVP (owner,
2026-12-28).

## What it should do

Choose a picture, drag one onto the page or paste one, and it's kept in the site's own Cloudflare
account and shown on the page. A picture's web address still works.

## Found (2026-12-28, Cloudflare's docs)

Where pictures could be kept, on Cloudflare's free plan:

- **R2**, its file storage: 10 GB free, but the account must go through a checkout first, even to
  use only what's free.
- **Workers KV:** 1 GB free, 25 MB a value, 1,000 writes and 100,000 reads a day. The docs name no
  checkout.
- **D1**, the site's database: 500 MB in all and 2 MB a value, shared with the pages.

The server has 10 ms of CPU a request, so it can't shrink a picture: the browser would, before
sending it.

## Decided (owner, 2026-12-28)

- **Kept in Workers KV.** R2, for more room, comes with setting up a site (T-163), as adding it needs a
  deploy.
- **The browser makes a picture smaller first**, and the original is never sent, so where a photo was
  taken isn't.
- **A panel beside the toolbar asks for one**, opened by its button or `/image`.
- **At `/uploads/<id>`**, for good: `/pictures` would stop a page being called Pictures.
- **A Pictures page**, with a search and a "Not used" filter; no folders or tags.
- **Taking one off a page keeps it;** only the Pictures page deletes, and never one a page uses. Which
  pages use it is recorded in the same write as each page's save.
- **`require-picture-description` is a problem**, as an icon with no name is.
- **The progress bar** is made from the system's general classes and one marker, `sf-track`, for what's
  left: its corners. As a block for pages: T-305.

What to try once a site has it: T-310.
