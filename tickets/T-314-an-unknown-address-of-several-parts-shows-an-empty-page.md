---
id: T-314
name: 'An unknown address of several parts shows an empty page'
epic: 'Split: site from platform'
type: bug
state: done
priority:
created: 2026-12-28
completed: 2026-12-29
related: [T-303, T-308]
---

## Who it's for and the problem

Visitors. An address no route matches and that has more than one part (`/foo/bar`, or a page's old
`/preview/<slug>`) shows the site's header and footer around nothing, and answers 200, where a
one-part address shows "Page not found." and answers 404. Seen on somefreq.com (0.3.1) and on
staging (0.4.0-rc.2), so not new in T-303, though T-303 moved published pages off `/preview/`, so
old links to them now land here.

## Questions when picked up

- Is it the app's router matching nothing, and the server answering 200 for it? T-308's longer
  page addresses will change which addresses can be a page's, so the two may be settled together.

## Done

Not tied to T-308: the catch-all only gets an address no route or page claims. An address no route
matches shows "Page not found." and answers 404 signed out (200 signed in, as a missing page does),
by Vue Router's catch-all route (`not-found`). One view says it (`NotFoundView`): the catch-all, a
made page that isn't there, and a collection that isn't there (it said "This collection does not
exist."). A doc that isn't there keeps its own message, inside the docs, and a collection's sheet
keeps "Page not found." for a page it hasn't. The server reads the catch-all from the app's routes
file, as it reads every other route. Old `/preview/<slug>` links land on it (not sent on, T-303).
