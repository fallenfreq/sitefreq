---
id: T-308
name: 'Made pages at addresses of several segments'
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-28
completed: 2026-12-30
related: [T-154, T-162, T-241, T-303, T-309]
---

## Who it's for and the problem

Site owners. A made page's address is one path segment (`/about`): a page can't be at
`/blog/first-post` or `/about/team`. The owner (2026-12-28): made pages should be able to have
addresses of more than one segment. Left out of T-303, which handles the clashes they bring.

## What it should do

A page's address may have several segments. T-303's checks hold as they are: an address a site's
code page or the platform has is refused when a page is given it, the pages list says when a code
page added since takes one, and the code page wins where both have it (the server matches with the
app's routes, as the app does).

## Agreed (owner, 2026-12-30)

A page's slug may hold several parts separated by `/` (`about/team`), each part a slug as today
(`shared/slug.ts`). The author types the whole address in the slug box. Collections keep a slug of one
part.

- T-303's checks hold for the whole address: a first part that is the platform's (`admin`, `c`, the
  server's words) is refused, an address a site's code page has is refused, and the pages list says
  when a code page added since takes one.
- Existing slugs are valid as they are: nothing stored changes, no migration.
- What takes a page's address as one part changes with it: the server's matching (`/:slug` and the
  editor's `/editor/:slug`), the drawing step, the sitemap and the links to a page.

Why not a parent page, as WordPress and Wix do (Webflow: folders): moving or renaming a parent changes
every child's address, which breaks links to them until T-309's redirects exist, and it needs a parent
picker, a migration and a guard against a page becoming its own ancestor. Here an address changes only
when its own page's slug does.

Accepted: `/about/team` needs no page at `/about`; renaming "about" across pages is an edit to each;
the pages list stays flat.

## Live

Live on Somefreq as Sitefreq 0.7.2 (2026-12-30).
