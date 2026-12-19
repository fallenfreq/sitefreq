---
id: T-205
name: Signing in on the dev server sends you back to somefreq.com, which the provider refuses
epic: 'Split: site from platform'
type: bug
state: done
priority: highest
created: 2026-12-19
completed: 2026-12-19
related: [T-158, T-166, T-201]
---

## What happens

Signing in on the dev server (http://localhost:8788) fails at the provider. Zitadel answers with
JSON: "The requested redirect_uri is missing in the client configuration". The server asked it to
send you back to `http://somefreq.com/auth/callback`, an address the dev sign-in client doesn't
list, instead of `http://localhost:8788/auth/callback`.

So nobody can sign in locally, and nothing an admin does can be tried in the real app on the
laptop: the editor's saves, the admin lists, the stylesheet's rebuild after an update (T-201). The
checks didn't notice, as none signs in on the dev server (below).

Found 2026-12-19, when T-201's rebuild was to be tried in the real app. Broken since 2026-12-14.

## Why

Somefreq's `wrangler.toml` gained a route on 2026-12-14 (`77935713`, T-166: somefreq.com served
by the Worker, `custom_domain = true`). In local mode `wrangler dev` then gives the Worker the
route's host in place of the real one: `request.url` and the `Host` header say `somefreq.com`,
and an `Origin` header the browser sent is rewritten too. Wrangler does it on purpose, as the
default (workers-sdk issue 14683, "wrangler dev rewrites in-Worker Host/Origin/request.url to the
routes host in local mode"; its fix, PR 14865, in wrangler 4.153.0, kept the default and added a
way out).

The server builds its own addresses from the request's (`docs/auth.md`), as it must to serve
whatever address a site has. So sign-in made the way back from `request.url`: somefreq.com, with
the dev server's `http`.

Measured on the dev server (2026-12-19):

- `GET /auth/login` redirects with `redirect_uri=http://somefreq.com/auth/callback`.
- Writes aren't refused: the browser's `Sec-Fetch-Site: same-origin` settles the forged-request
  check (`docs/auth.md`, "Forged requests") before the rewritten `Origin` is read. A write with no
  `Sec-Fetch-Site` and a localhost `Origin` would be.
- Live isn't affected: there the request's address is the real one.

### Why no check caught it

- The platform's checks run on the test site (T-158), whose `wrangler.toml` has no route.
- Somefreq's own checks run on its dev server, but fake who's signed in: none asks `/auth/login`
  for its way back.
- T-166's own checks were made on live (the route's purpose), where it works.

## What should happen

The dev server sees the address the browser used, as live does: `localhost:8788`, or
`localhost:5173` through Vite's server (which keeps the browser's `Host`, `client/build`'s
proxy). Signing in there comes back to the same address. Live keeps its route.

## The fix

The way wrangler gives for it (4.153.0 and later): `wrangler dev --infer-origin-from-routes=false`,
which "preserves the real local origin without removing routes from the config". Not
`--local-upstream localhost:8788` or `[dev] host`: they fix the host to one address, so signing in
through Vite's server (5173) would come back to 8788.

1. Wrangler from 4.147.0 to the newest (4.176.0), still pinned (`docs/database.md`, "Decisions"),
   in both sites that run it (Somefreq and the test site).
2. Somefreq's `dev` command passes `--infer-origin-from-routes=false`. The test site has no route,
   so it needs none; any site with a route does (the hosting doc says so).
3. A check in Somefreq's own checks: `/auth/login` on the dev server sends the provider a way back
   on the address the page used. It fails today.

## How to see it

1. `pnpm dev`, then open http://localhost:8788/admin/pages in Chrome.
2. The provider's page shows the JSON error above, and its address has
   `redirect_uri=http%3A%2F%2Fsomefreq.com%2Fauth%2Fcallback`.

Or, with no browser: `curl -sD - -o /dev/null 'http://localhost:8788/auth/login?returnTo=/'` and
read `redirect_uri` in the `Location` header.

## Done (2026-12-19)

Wrangler 4.176.0 in both sites, Somefreq's `dev` passes `--infer-origin-from-routes=false`, and
Somefreq's checks have "signing in comes back to the address the page used" (it failed before the
fix with `http://somefreq.com/auth/callback`). Tried in Chrome on the dev server: the provider
took the way back and signed the admin in.
