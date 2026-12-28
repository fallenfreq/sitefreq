---
id: T-308
name: 'Made pages at addresses of several segments'
epic: 'Split: site from platform'
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-154, T-162, T-241, T-303]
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

## Questions when picked up

- A slug can't hold `/` today (`shared/slug.ts`): how an author writes a longer address, and
  whether a page's address follows a parent page or a collection.
- What the platform's first parts (`/c`, `/admin`…) mean for a longer address's first segment.
- The drawing step, the sitemap and the editor's links, which take a page's address as one segment.
