---
id: T-337
name: Errors written to the logs lose their own message
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-301, T-332]
---

## What happens

A server fault logged with its error, as `console.error("A public page's reads failed:", error)`
does (`api/src/server/appPage.ts`), reaches Cloudflare's Workers Logs with the platform's text and
the code location only: Somefreq's entry of 2026-12-29 (`GET /`, version 6d792413) reads "A public
page's reads failed: at index.js:29778:13 …", with no line saying what failed. The cause isn't
measured: Cloudflare's handling of an error given as a second argument, or the error itself (its
`stack` without its usual first line).

## What should happen

An admin reading the logs (Cloudflare's dashboard, or T-332's Logs page) sees what failed: the
error's own message, and its location.

## How to see it

Cloudflare dashboard, Workers & Pages, somefreq, Logs, 2026-12-29 around 08:29 UTC, level error;
or T-332's trial query (`$metadata.message` of that event). Measure first: log a known error on
staging both ways (as the second argument, and as its message and stack written out) and read what
arrives, before changing the platform's log calls.
