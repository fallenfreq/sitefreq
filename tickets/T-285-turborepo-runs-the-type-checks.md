---
id: T-285
name: Turborepo runs the type checks
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-269, T-286]
---

Since T-269 the client's and the sites' type checks check everything each time, which is right but
slow: about 25 to 30 seconds for `pnpm typecheck --all`, whatever changed. Turborepo keeps each
package's last result and reuses it while nothing that package reads has changed, comparing what the
files hold, other packages' included. It's the usual tool for a repo of several packages, and its docs
advise against TypeScript's own way of linking them.

## What changed

- `pnpm typecheck` runs each package's `type-check` through Turborepo (`turbo.jsonc`). With nothing
  changed it answers in about 4 seconds, and in about 20 when everything runs.
- The commit hook runs the same command, and `scripts/typecheck.mjs`, which chose the packages from the
  staged files, is gone. So a commit of deletions is checked too (T-286), and an error in another
  package's uncommitted files now stops a commit, where only the packages the commit touched were checked.
- A pass made with other libraries installed than the lockfile's was reused after `pnpm install`, so
  what's installed now counts as something every package reads. The command also refuses to run if
  a package's version or dependencies, or most pnpm settings, have changed since the last install (pnpm's
  `verify-deps-before-run`, for this command only; it doesn't look at a change to the lockfile alone).
- Nothing leaves the machine: the remote cache and the usage reports are off. GitHub keeps no cache, so
  its checks run everything.
- The api's `compile` removes what a source file since renamed or deleted was compiled to. Turborepo
  doesn't read `dist/`, so a pass that old output allowed would have been kept, and shared.

A change in `api`, `shared`, `design-system` or `eslint-config` reruns every package's check, as the
root depends on those four.
