---
id: T-332
name: Recent logs in the admin
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-163, T-301, T-326]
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
