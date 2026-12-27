---
id: T-291
name: "Node's types match the Node floor"
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-250, T-292]
---

Since T-250 the platform's packages say they run on Node 24 or later (`engines`), the version the
repo and GitHub's checks run, but everything typed for Node is typed for Node 20: the sites' and
the client's node and e2e configs extend `@tsconfig/node20` and load `@types/node` 20.19.13, and the
api's scripts and tests use the same types. So Node-side code is checked against Node 20's
built-ins while it must run on 24, and `node:sqlite`, which the seed's in-memory database uses
(`api/scripts/d1Memory.mjs`), has no types there.

They move to `@tsconfig/node24` and `@types/node` 24, wherever they're declared.

Done: `@tsconfig/node24` 24.0.6 and `@types/node` 24.19.5 (the 24 line as of 2026-12-27) in the
api, the client and both sites; every package's type check passes on them unchanged.

Then (2026-12-27, two reviews): TypeScript's `ESNext` lists grow with TypeScript, and with 6.0 they
declare what Node 24 lacks (`Map`'s `getOrInsert`, base64 on byte arrays, `Temporal`,
`Symbol.metadata`) and the sites' Workers lack in part (`Temporal` and `Symbol.metadata`, at their
compatibility date; measured). `@tsconfig/node24` names some of them; the api, its Node code and
the sites' servers named all. The server code runs on Workers and in Node (a site's commands and
tests), so every config that types only Node or Workers code names `ES2025`, a fixed standard both
have all of (measured): the client's and the sites' build configs, the api's (target too; its built
code is unchanged), the sites' servers', and the api scripts', which had TypeScript's default, the
browser's included.
