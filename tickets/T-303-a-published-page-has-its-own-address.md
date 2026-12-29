---
id: T-303
name: A published page has its own address
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-29
related: [T-154, T-162, T-163, T-241, T-279, T-308, T-309]
---

## Who it's for and the problem

Site owners and their visitors. A page called About, once published, is at `/preview/about`, not
`/about`: only the home page has an address of its own. "Preview" reads as if the page isn't
finished. For the MVP (owner, 2026-12-28).

## What it should do

A published page is at `/<its slug>`.

- A slug that would cover a platform page is refused: T-241. So is one the server answers itself
  (`/trpc`, `/auth`, `/styles`, `/uploads`), which no list names today: a site's own route can take one
  now (`joinRoutes`).
- A site's own routes (its `routes` setting) and its files need the same answer.

T-279 names `/preview/<slug>` to search engines as a page's proper address, so this is better done
before many pages are indexed. It changes the same files, so it comes after T-279.

With T-279, a page's address comes from one place, which the app's routes, the server and what search
engines are told all read (`publicPagePaths`, `api/src/routes/publicPageReads.ts`). What's left is
what `/<slug>` has to avoid: the platform's own addresses and the site's routes. `joinRoutes` refuses
a site route under `/preview` or `/c` today, and changes with it.

## Decided (owner, 2026-12-28)

- **A site's code pages may have any address** the platform doesn't own (T-154), one segment
  included (`/contact`): a rule keeping them off one segment was tried and dropped as an arbitrary
  restriction. Made pages stay at one segment here; addresses of several segments are T-308.
- **Where a code page and a made page share an address, the code page wins,** in the app and on
  the server alike. Why the server can tell: the site's build writes the app's routes, the
  platform's and the site's, among its files, and the server matches with them as the app's router
  does (Vue Router's ranking puts a fixed address above `/:slug`). Cost: the build loads the site's
  `src/site.ts` in Node, about a second.
- **Clashes are caught where they arise:** a page's slug changed to an address a platform page, a
  platform first part, the server (`/trpc`, `/auth`, `/styles`, `/maintainer-docs`, `/uploads`), `index` (Cloudflare's files send `/index` to `/`) or a site's code page has is
  refused, naming it; a page made from a name skips such a slug as one in use ("Glossary" gets
  `glossary-2`). A platform update that adds an address: T-162's update check. The site's own code
  adding one: the admin pages list says so on the page whose address it took.
- **Somefreq's Contact becomes a made page** (owner), in Somefreq's own repo once this is released:
  the page made on live first, then the code route taken out.
- **One address a page:** an admin sees an unpublished page at `/<slug>` too; "preview" goes.
- **`/preview/<slug>` is moved, not sent on** (owner): a redirect would keep `/preview` the
  platform's, a special address no page or site route could use. Nothing stored links to it. `/home`
  is the home page, canonical `/`.
- **A changed slug leaves its old address naming nothing,** as today: redirects from old slugs are
  T-309.
- **A site's top-level files with no dot** in their name take that address from a page: an accepted
  limit, in `docs/sites.md` (a slug can't hold a dot, so other files never meet a page).
- test-site's code page moves from `/about` to `/examples/code-page` ("A page in code"), `/about`
  sent on to it; whether the template starts with an About page made in the editor is T-163's.
