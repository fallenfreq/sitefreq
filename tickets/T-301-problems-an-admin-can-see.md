---
id: T-301
name: "Problems in the browser reach Cloudflare's logs"
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-30
related: [T-163, T-279, T-332]
---

## What

The owner's idea (2026-12-28): problems that people meet in their browser are sent to the server
and kept in Cloudflare's logs, beside the server's own, so the site's owner sees them in
Cloudflare's dashboard. Until this, they never left the browser's console. Showing them in the
admin, from any log provider, is T-332.

## First cases, from T-279

The admin's browser draws pages ahead of time, and its problems stay in its console:

- a page it couldn't draw or store (a refused drawing already shows the admin a notice);
- a drawing realm that crashed or hung.

The server's side of T-279 (a public page whose reads failed) is in Cloudflare's logs already.

## Agreed

- What a report holds (owner, 2026-12-30): what Sentry sends by default (the error's message and
  stack, the page's address, the browser, the Sitefreq version, which problem) and the account's
  id when signed in, never its email. Not the page or a paste itself. The reports go to the site's
  own Cloudflare account, beside the database that already holds what a message might quote, so
  no one new can see it: Sentry scrubs because it sends to a third party.
- What stops flooding (owner, 2026-12-30), the same for everyone, signed in or not, as Sentry does:
  the browser sends a problem once a page load and at most about 10 a page load; the server refuses
  a report over a fixed size (about 8 KB) or not a report's shape, and takes the account from the
  sign-in, never the report; Cloudflare's rate limiter for Workers drops more than about 10 a minute
  from one address. Why: a free plan's logs stop for the day at 0.5 GB, the server's own with them.
  Accepted limit: the limiter counts per location, so many addresses get through (Cloudflare's to stop).
- Which problems count (owner, 2026-12-30): only what someone must act on. Not noise, not what's
  expected, and not what the person is already told because the app is working as it should, even
  where the code calls it an error. The list each place is judged by goes to the plan's review.
