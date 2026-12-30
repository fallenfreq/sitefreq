---
id: T-301
name: "Problems in the browser reach Cloudflare's logs"
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-279, T-332]
---

## What

The owner's idea (2026-12-28): problems that people meet in their browser are sent to the server
and kept in Cloudflare's logs, beside the server's own, so the site's owner sees them in
Cloudflare's dashboard. Today they never leave the browser's console (`docs/errors.md`, "Known
issues"). Showing them in the admin, from any log provider, is T-332.

## First cases, from T-279

The admin's browser draws pages ahead of time, and its problems stay in its console:

- a page it couldn't draw or store (a refused drawing already shows the admin a notice);
- a drawing realm that crashed or hung.

The server's side of T-279 (a public page whose reads failed) is in Cloudflare's logs already.

## Questions when picked up

- What a report holds, and never what was written: a paste can be someone's private writing.
- What stops anyone flooding the logs through it (sign-in, a size and rate limit).
- Which browser problems count: crashes, failed saves, the paste notice's misses.
