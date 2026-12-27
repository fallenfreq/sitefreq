---
id: T-293
name: "The tests' database is Cloudflare's D1"
epic: 'Split: a release to install'
type: idea
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-292]
---

The api's tests, the client's browser checks, the component preview, the seed command and a site's
tests run the platform's code on our own D1 in memory (`api/src/node/d1Memory.ts`): a few
functions over `node:sqlite` shaped like D1's binding. Since T-292 it's TypeScript, typed by its
own shape (`MemoryD1`), which isn't Workers' `D1Database`: D1's methods give whatever type the
caller names (`first<T>()`, `all<T>()`), which only a cast could give. So drizzle's d1 driver takes
it only where Workers' types aren't loaded, where its parameter falls back to accepting anything:
the api's Node code is checked with Node's types alone, and a site's test that loads Workers'
types can't hand it to drizzle (measured 2026-12-27, the T-292 review).

Cloudflare's own way to run D1 in Node is Miniflare, the engine `wrangler dev` uses, reached
through wrangler's `getPlatformProxy()`: a real D1 binding, typed `D1Database`, with D1's own
behaviour (its batches, its limits). Measured 2026-12-27 from an installed site: a database starts
in about 300 ms and takes the platform's migrations in about 470 ms, against 26 ms for both with
ours; the tests make a fresh database for most cases. So the choice is speed and our own small copy
of D1, or D1 itself, typed, at that cost (fewer databases per test file would cut it).
