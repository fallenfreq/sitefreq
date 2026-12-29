---
id: T-241
name: "A stored page's address can't take a platform address"
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-26
completed: 2026-12-29
related: [T-230, T-303]
---

**Who it's for and the problem.** Site authors, once pages made in the editor have addresses of
their own. Today they're shown only at `/editor/<slug>` and `/preview/<slug>`, so a page whose slug
is `admin` can't take `/admin`. A site's own routes are refused at startup if they start with a
platform first part (`joinRoutes`); stored pages have no such check yet. Raised by the owner during
T-230 (2026-12-26).

**What it should do.** When stored pages get their own addresses, a slug that would cover a
platform page (any address under the platform's first parts, as `joinRoutes` reads them) is refused
in the editor with a message naming the platform's page, and the server refuses it too.

**Built in T-303 (2026-12-28),** done with it: a page's slug changed to an address the platform or
a site's code page has is refused, naming it; one made from a name skips it. The server's own
addresses are among the platform's.
