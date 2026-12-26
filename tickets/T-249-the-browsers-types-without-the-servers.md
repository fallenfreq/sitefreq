---
id: T-249
name: "The browser's types without the server's"
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-247, T-251]
---

A site's browser code types its calls to the server from the api's router (`@sitefreq/api/appRouter`,
`api/src/routes/appRouter.ts`). That file names Cloudflare Workers' types
(`/// <reference types="@cloudflare/workers-types" />`) and reaches drizzle through `api/src/db.ts` and
`api/src/auth/sessions.ts`, so a site's browser type check loads the server's types beside the browser's.
Measured outside the repo (2026-12-26, `~/cfp-stack-parked/t160-cut/t160-outside-site.md`): 53 errors in
the Workers types and 13 in the DOM's, where the two clash, and drizzle's 76 errors, all in the browser
check. The old plan's review found the same ("Workers/DOM conflicts") and asked for the browser's and
the server's types to be kept apart (`~/cfp-stack-parked/platform-split-handover/plan.md`, "Release
packaging and public types").

What it should do: the type files a browser check loads reach no Workers or drizzle types. The
router's type is still made from the router (no hand-written copy of what it takes and gives); what
leaks is found by following what the shipped type file imports, and fixed where it's made. Checked by
T-251: test-site's browser check, on built packages, loads no Workers or drizzle types.
