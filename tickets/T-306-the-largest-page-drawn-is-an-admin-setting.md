---
id: T-306
name: The largest page drawn ahead of time is a setting an admin can change
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-279]
---

## Who it's for and the problem

Since T-279, a published page is drawn ahead of time in an admin's browser and stored. The Worker
joins the stored drawing into each visitor's page. A page whose drawing is over a size limit isn't
drawn: visitors get the page as before T-279, built in their browser, and search engines see less
of it. The limit is fixed in code at 1,000,000 bytes (`MAX_DRAWING_BYTES`), and admins don't know
it exists.

The Worker's CPU time per request grows with the drawing's size, and Cloudflare's free plan allows
10 ms. Occasional overruns are allowed; a Worker that goes over consistently is cut off with error
1102 ("Worker exceeded resource limits"). Measured on live, 2026-12-28 (Cloudflare's per-request
CPU time, 20 requests each):

| Page                             | Middle | Highest | Over 10 ms |
| -------------------------------- | ------ | ------- | ---------- |
| About 30 KB (Somefreq's own)     | 4–5 ms | 16 ms   | 1 in 10    |
| 990 KB of content (947 KB drawn) | 18 ms  | 58 ms   | every one  |
| A missing page, nothing drawn    | 3–4 ms |         |            |

So a page costs about 4 ms plus about 1.4 ms per 100 KB, reaching 10 ms at about 400 KB. A paid
plan, or a site whose pages are all small, can afford a higher limit than a free one with long
pages.

## What it should do

- An admin page shows the limit as a setting, with why it's there: above it, pages aren't drawn
  ahead of time and visitors get them built in their own browser, as before. If Cloudflare starts
  refusing visits for using too much CPU, lower the setting or make the pages smaller.
- The default suits the free plan (about 300 KB, from the numbers above).
- A change applies at the next redraw: pages over a lowered limit lose their drawing, and pages
  under a raised one are drawn.
- The setting says which pages are over it, so an admin can see what a lower one would cost.
