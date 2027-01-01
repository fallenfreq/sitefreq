---
id: T-351
name: "A site's Cloudflare key"
epic: 'Split: setting up a site'
type: feature
state: done
priority:
created: 2027-01-01
completed: 2027-01-01
related: [T-163, T-326, T-332, T-342, T-346, T-349, T-350]
---

## Who it's for and the problem

The Logs page reads a site's logs with a read-only Cloudflare key set as the host's secret by hand
(`CLOUDFLARE_READ_TOKEN`; docs/hosting.md, "Logs"), and Cloudflare's email (T-342) and the hosting
allowances page (T-326) need keys too. An owner who doesn't write code can't set a secret, and
setup can't make a key (T-163, its trials).

## What it should do

One Cloudflare key per site, for all of it (T-163, its decisions: the site's Cloudflare
key):

- In the admin, a link opens Cloudflare's key page filled in: the name, the whole account, and the
  permissions the site uses (Workers Observability Read; Email Sending Write; Email Routing Addresses
  Write; T-326's when it lands). The owner creates the key and pastes it back.
- The site keeps it sealed in its database, and the Logs page, the Email page and T-326's read it
  from there. A key in the host's settings wins (T-163, its decisions: where a secret is kept; T-350 writes
  that into docs/hosting.md, "Settings", and this ticket adds its key there): the admin then shows
  it as set in the hosting's settings, with no box or link, and a feature it lacks a permission for
  says to replace it there. So Somefreq's stays until its owner changes it. The key's setting is
  `CLOUDFLARE_RUNTIME_TOKEN` (the owner's name, 2027-01-01), as `CLOUDFLARE_READ_TOKEN` says "read"
  and the key will write: the running site's key, against the build's `CLOUDFLARE_API_TOKEN`, which
  is Cloudflare's name and can't change. docs/hosting.md gets a short table of the two: who sets
  each, when it's used, and what it may do. Somefreq's secret is renamed when this goes live, with
  the owner's go-ahead.
- A feature that needs a permission the key lacks says so, with the link again, to replace it.

What's Cloudflare's (the link, the permissions, the calls) is its provider file's; the page asks
the hosting's provider what connecting takes, so another host brings its own way. The Logs page's
other settings (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_WORKER_NAME`) need a source too: the key's own
account, and the deploy (T-349). One key, not one for each task: T-163, its decisions.

No DNS Edit (owner, 2027-01-01). T-342's trial (2026-12-31, its worktree) found that adding a
gentler DMARC record, before turning email on puts Cloudflare's strict one in, takes permission to
edit the zone's DNS, which could also repoint the domain; a key the site keeps for good doesn't
get that. Before turning email on, the Email page (T-342) looks the domain's DMARC record up in
public DNS, needing no permission, and if there's none shows the one record to add and a link to
Cloudflare's DNS page, and waits.

## Built (2027-01-01)

- A Hosting page in the admin (after Logs) holds the key; T-326's allowances can join it. Its words
  and link are the provider's. States, in order: not connected (no Worker name), set in the host's
  settings (or part of it, saying what's missing), saved, none. No remove: deleting the key at
  Cloudflare takes it away. The Logs page links to the Hosting page, where the link to Cloudflare is
  (the "link again", one link in one place).
- The key's account is its own: Save asks Cloudflare which accounts it reaches (`GET /accounts`,
  tried with the Logs key: its one account) and keeps the one with the key. So the host's group is
  `CLOUDFLARE_RUNTIME_TOKEN` with `CLOUDFLARE_ACCOUNT_ID`, both or neither; the deploy gives only the
  Worker's name (T-349). A key reaching several accounts is refused.
- The logs permission is Observability Read (the one the Logs key has), not Workers Observability
  Read, a different permission. All three are the account's; the link ticks email's as Edit.
- A key that won't open (the site's secret changed without the previous one) counts as none.
- Go-live (the owner's yes): Somefreq's releases go live by themselves, so set
  `CLOUDFLARE_RUNTIME_TOKEN` (live's, and staging's preview secret) to the Logs key before the release
  reaches it, then delete `CLOUDFLARE_READ_TOKEN`. Its `CLOUDFLARE_ACCOUNT_ID` stays in `[vars]` and
  `[previews.vars]` (the host's key's partner), and its `wrangler.toml` comment naming the old secret
  and "Logs" points to "The site's key to its host". A name taken away: released as major.
