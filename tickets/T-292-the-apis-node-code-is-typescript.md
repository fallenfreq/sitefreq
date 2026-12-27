---
id: T-292
name: "The api's Node code is TypeScript"
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-248, T-250, T-251, T-252, T-291]
---

The api's code that runs in Node, its three commands (`sitefreq-migrations`, `sitefreq-seed`,
`sitefreq-check-themes`) and the helpers a site's tests use (`./d1Memory`, `./migrations`,
`./themeFileBuild`), is plain JavaScript in `api/scripts/*.mjs`, with types written by hand beside
it. Nothing checks them against the code, and they had drifted: `d1Memory.d.mts` declared only
`memoryDatabase`, while `docs/sites.md` tells a site's tests to use `createMemoryD1`, so a site
writing its tests in TypeScript got an error. Hand-written types beside the code are what the
repo's rules refuse (types come from the code). T-250 added none, by the owner's decision.

It becomes TypeScript built with the rest of the api, the usual way for a TypeScript package's
commands: its types come from the code, and its imports of the api's own code are typed, not read
from `dist/` by a path. It runs in Node, not on Workers, so it's a type project of its own. The
commands and exports name the built files; the repo's own users of the helpers (the api's tests,
the client's browser checks and preview, Somefreq's tests) read them as a site does. The repo's
own TypeScript tools (`maintainerDocs.ts`, `release.ts`, `themeSchema.ts`), which Node runs as
they are and no package ships, stay as they are. Before T-252 publishes, so the first release has
its types. Needs T-291 first: Node 20's types have no `node:sqlite`, which the in-memory database
uses.
