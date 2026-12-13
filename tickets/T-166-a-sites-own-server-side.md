---
id: T-166
name: "A site's own server calls, tables and secrets"
epic: 'Split: site from platform'
type: chore
state: unstarted
priority:
created: 2026-12-13
completed:
related: [T-154, T-157, T-158, T-159, T-160, T-167]
---

A site can add pages to the platform's front end (T-154), but not to its server: the server's
calls, its tables and their migrations, and the secrets it reads are the platform's alone. The
map demo is Somefreq's, not the platform's, and is the one feature that has a server side: its
markers and tags calls, the Maps key call, the `map_markers`, `tags` and `marker_tags` tables,
and `GOOGLE_MAPS_API_KEY`. Its front end moves to Somefreq's package in T-157; these stay in the
platform's API until this ticket.

The usual way (Payload, Strapi, Directus, Nuxt): the site's own code holds its server calls and
tables, and hands them to the platform's server when it starts, as its front end hands over its
routes. So Somefreq's package gets a server part beside its front end, and its server start
starts the platform's, giving it Somefreq's calls (joined to the platform's, a clash refused, as
routes are), its tables and migrations, and its secrets. Then the map's server parts move in,
and the platform holds nothing of Somefreq's.

Check first: the server runs as Cloudflare Pages Functions built from `api/`, the Pages
project's root folder. How a site's server start can be the function's entry without the
platform importing the site, and whether that moves the deploy root (release stage, T-160), is
measured before the design goes to the owner. So is how a site's migrations sit beside the
platform's in one database.

The platform's seed also adds Somefreq's menu collections (`MENU_COLLECTIONS` in
`api/scripts/seed.mjs`): Somefreq's content in a platform file, which moves with its data.

A component shared or sold through the component store, later, may bring a server side too, so
the design suits a component's as well as a site's (T-167).

This supersedes the plan's line in T-159 that keeps the Maps settings as an optional platform
feature: the map and its key are Somefreq's.
