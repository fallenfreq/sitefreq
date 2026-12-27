---
id: T-291
name: "Node's types match the Node floor"
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-250]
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

A known limit, accepted (2026-12-27, the review): `@tsconfig/node24`'s `lib` names TypeScript's
`ESNext` lists, which grow with TypeScript, so with TypeScript 6.0 the configs built on it allow
`Map`'s `getOrInsert` and `getOrInsertComputed`, which Node 24 lacks. A use fails the moment the
config file runs ("not a function"). The standard base stays as it is; it covers the build and
Vite configs, not the platform's code.
