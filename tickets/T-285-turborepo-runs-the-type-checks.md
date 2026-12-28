---
id: T-285
name: Turborepo runs the type checks
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-269]
---

Since T-269 the client's and the sites' type checks check everything each time, which is right but
slow: about 25 to 30 seconds for `pnpm typecheck --all`, whatever changed. Turborepo keeps each
package's last result and reuses it while nothing that package reads has changed, comparing what the
files hold, other packages' included. It's the usual tool for a repo of several packages, and its docs
advise against TypeScript's own way of linking them.

## What should happen

- `pnpm typecheck` runs each package's `type-check` through Turborepo. With nothing changed it answers
  in a few seconds, and a change reruns the packages that read it and no others.
- It never passes from an old result: each fault T-269 found still fails with full caches, and so does a
  change to a file a check reads outside its own package.
- Nothing is sent anywhere: no remote cache, and no usage reports.
