---
id: T-259
name: "A site's own server calls without its server's types"
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-166, T-249]
---

## What happens

A site with server calls of its own types its browser calls from them (`createSiteTrpcClient<typeof
somefreqCalls>()`, T-166), so its browser check reads its server's code. Their answers are typed with
Workers' names (drizzle's D1 results), so Somefreq's browser check loads Cloudflare Workers' types
(`somefreq/tsconfig.app.json`, since T-249), and its browser code can use server-only names,
`new HTMLRewriter()` or `D1Database`, unchecked. Any site with calls of its own meets the same.

## What should happen

A site's browser check loads no Workers types, and its own calls are still typed from its server's
code, as the platform's are since T-249 (built types, the database's replies not passed on).

Tried in T-249's review: Somefreq's browser config referencing its server config, which writes type
files, made the map markers' answers `unknown`, as drizzle's D1 types don't resolve without Workers'.
