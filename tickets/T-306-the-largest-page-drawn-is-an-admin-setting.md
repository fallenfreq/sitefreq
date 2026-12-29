---
id: T-306
name: A drawn page costs the same CPU whatever its size, with no size setting needed
epic: Editor
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-29
related: [T-279, T-326]
---

## Who it's for and the problem

Since T-279, a published page is drawn ahead of time in an admin's browser and stored, and the
Worker joins the stored drawing into each visitor's page. The Worker's CPU time per request grew
with the page's size, and Cloudflare's free plan allows 10 ms; a Worker that goes over consistently
is cut off with error 1102. Measured on live, 2026-12-28: a 30 KB page 4–5 ms, a page with 990 KB of
content 18 ms, every visit over 10. The ticket first asked for an admin setting for the largest page
drawn, about 300 KB by default.

## What was done instead

Measured where the time went, then fixed the cause, so no limit or setting is needed:

- **0.4.0:** a page's stored content is sent as stored, not encoded again on each visit, at its own
  address (`/page-content/<slug>`). The content read went from 12 to 5 ms a MB; a drawn 1 MB page
  still cost 17 ms.
- **0.5.0:** the rest was D1 handing the drawing and the content to the Worker as text. Drawings and
  page content are now kept in Workers KV (`DRAWINGS`) and streamed into the answer unread. On
  staging, a drawn 985 KB page: 7 ms (was 17), a small one 6 ms. An admin's background save of a
  near-1 MB page takes 11–14 ms, and succeeds; one refused would be drawn again on the next admin
  visit. The free plan's KV allowances: docs/hosting.md, "Drawings". A page to show them: T-326.

The 1 MB save limit (`MAX_DRAWING_BYTES`) stays as it was. Live on Somefreq with 0.5.0, 2026-12-29.
