---
id: T-332
name: Recent logs in the admin
epic: Bigger work
type: feature
state: done
priority:
created: 2026-12-30
completed: 2026-12-30
related: [T-163, T-301, T-326, T-337]
---

## Who it's for and the problem

A site's admin. The server's problems are in Cloudflare's logs, and the browser's will be too
(T-301), but seeing them means leaving the app for Cloudflare's dashboard, which a site owner may
not have or know. The owner (2026-12-30): "we need to show the logs or at least recent ones in the
admin panel", designed "with the possibility of logs coming from other providers like other aspects
of the platform".

## What it should do

An admin page showing recent logs (the server's and the browsers'), read from wherever the site's
logs are kept, with Cloudflare as the first provider. The page doesn't know which provider it is,
as picture storage is KV or R2 (T-326) and signing in is any OpenID provider.

## Questions when picked up

- What each provider can give: Cloudflare's Workers Logs through its API (a read-only token the site
  keeps as a secret, made at setup, T-163, as T-326's usage page needs), or a provider a site
  sends its logs to instead.
- The provider's shape: the least a log reader needs (recent entries, newest first, a level and a
  source), so another provider is one more file, not a change to the page.
- How far back, and whether the page filters (errors only, browser or server).
- Kept apart from T-301, which only gets the browsers' problems into the logs.

## Decided when picked up (2026-12-30, owner)

- The page: an admin Logs page, newest first, 50 at a time, Show older back as far as the provider
  keeps (Cloudflare's free plan: 7 days). A row: time, level, from the server or a visitor's
  browser, message, page address. One switch, Problems only (errors and warnings), on at first:
  most entries are routine and the page is opened to find what went wrong. No search, dates or
  source filter: the row says the source, and the provider's own dashboard is there for more.
- The key: a read-only Cloudflare API token (Workers Observability Read, the site's account
  only) kept as a Worker secret, as T-326 plans; the account ID and Worker name are plain
  settings. Setup (T-163) makes it later, T-326 adds its permission to the same key; until then
  made by hand. A site without it: the page says logs aren't connected and how.
- The reader: as signing in, one place names the provider; the reader takes problems-only, a
  count and where the last batch ended, and gives entries newest first (time, level, message as
  logged, page address) with a marker for older, or "not connected". Cloudflare's is one file.
  Browser or server is decided once by the platform from its own fixed browser-report message,
  not by each reader. Admins only (the entries hold account IDs and browser details).
- First a trial call with Somefreq's key: newest-first order, which field holds the address, how
  a line with a message and details is stored.

## Found by the trial call, and decided (2026-12-30, owner)

- The key: "Workers Observability" is marked legacy; its successor **Observability Read** (whole
  account, no expiry) is accepted by the query and works. Made as Somefreq's account token
  "Somefreq: read logs"; kept outside the repo until set as the site's secret.
- Events come newest first. Each request has its own info entry ("GET https://…"); console lines
  are `$metadata.type` `cf-worker`. A request's address is `$workers.event.request.url`;
  `console.log` lines carry no level (taken as info).
- A line with a text and a details object is stored as the object's fields, with the text as
  the message unless the object has its own `message`, which replaces it. So a browser report never
  reaches the logs as "A browser met a problem": the platform's fixed text can't mark the source.
  Decided instead: the platform writes `from: "browser"` into a browser report's details, and the
  page reads that; a browser row shows the browser's own message and the page the visitor was on.
- Staging's entries are in the same Worker's logs, marked with the preview's name
  (`$workers.preview.slug` `staging`). Decided: each Logs page shows its own: live only entries
  without a preview, staging only its preview's, told by a plain setting staging alone has; the
  key is set for both (previews keep their own secrets).
- An error logged as details loses its own message: parked as T-337, not part of this ticket.

## Done (2026-12-30)

Live on Somefreq in Sitefreq 0.8.5 (Somefreq PR 11, main dc6125b); the key set for live and staging.
Follow-up from the first look at live: a long request address squeezed the message column, so the
message and address cells wrap anywhere, as the themes page's names do.
