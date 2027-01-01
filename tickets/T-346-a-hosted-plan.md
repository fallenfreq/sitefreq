---
id: T-346
name: 'A hosted plan: sites we host'
epic: 'Hosted plan'
type: feature
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-162, T-163, T-332, T-326]
---

A placeholder, collecting what a hosted plan needs as it comes up. When the plan starts, this is
checked against the code of the day and cut into session-sized tickets, as the split's stages are.

The owner (2026-12-31): besides sites set up on their owners' own accounts (T-163), we'll offer a
plan where we host the site. Owners there get no access to our Cloudflare account.

## Found so far

- **Updates (T-163, 2026-12-31):** hosted services (WordPress.com, Shopify, Squarespace, Ghost's)
  update every site themselves; keeping themes and components working across releases is the
  platform's job (a theme's `engines`, and after 1.0 nothing taken away without warning).
- **Logs (T-163, 2026-12-31):** a site on its owner's account connects its Logs page with a
  read-only Cloudflare key (T-332). A key like that reads every Worker's logs on its account, so on
  a shared hosting account a site must not hold one: each site sees only its own logs, by a way of
  the hosted plan's own. The same for the hosting allowances page (T-326). The host connects these
  when it makes the site, so its owner never sees a "connect" step.
- **Connect Cloudflare (T-163, 2027-01-01):** a site on its owner's account gets its Cloudflare key
  by the pasted key: a filled-in link to Cloudflare's key page, the key pasted back and sealed in
  the database. A "Connect Cloudflare" button (Cloudflare's own sign-in apps) can be added beside
  it once we run one fixed page for it: Cloudflare returns only to the exact addresses on an app's
  list, and a self-hosted site's address isn't known to us. Our app (public, in our account) lists
  that page, which passes the owner on to their site. Tried on a private test app: the three
  permissions, renewal hourly. Both ways end in the same sealed key, so an owner can switch by
  replacing it. Whether to open the page to self-hosted sites too, and how it refuses to pass a
  key on to a site that didn't ask: decided when it's built.
