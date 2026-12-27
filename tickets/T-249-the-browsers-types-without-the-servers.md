---
id: T-249
name: "The browser's types without the server's"
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
related: [T-160, T-247, T-251, T-259, T-269]
---

## What happened

The editor's browser type check read the api's source, and the api's router file loaded Cloudflare
Workers' types for it (added 2026-10-06, fbdff32a, as the api's own files name the database's
`D1Database`). So browser code could use server-only names, `new HTMLRewriter()` or `D1Database`,
and pass the check (measured 2026-12-26). The package export pointed sites' browser checks at the same
source file, so a site got the same.

## What changed

- `@sitefreq/api/appRouter` gives the router's built types, as the api's other exports do, and the
  router no longer loads Workers' types. The client reads the api only through its package, as
  Somefreq and test-site already did.
- The guarantee of 293354b8 (2026-10-01) holds: an api change the client doesn't fit fails the
  client's check. The client's check lists the api's built types, so its cache sees them change, and
  the commit check builds the api first. A renamed api call, or a changed answer, fails the client's
  check in the commit check with the api built before the change (tried 2026-12-27); the sites'
  checks catch it only in a fresh run, as in CI (T-269).
- The two deletes (`adminPages.delete`, `adminTags.delete`) answered with the database's own reply,
  typed with Workers' `D1Response`. They answer with what they deleted, as the api's other changes do,
  and with "Page not found" or "Collection not found" when there was nothing to delete, as updating does.
- Somefreq's browser check reads its own server's calls, whose answers are typed with Workers' names; it
  had them only through the router's line. Its config names them itself; T-259 keeps a site's own
  server types out of its browser check.

drizzle's types still load in a browser check through the router's types (the request's context, the
theme rows). They define nothing global, and other libraries' type files are skipped, as T-251 settled.
