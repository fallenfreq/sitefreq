---
id: T-286
name: A commit that only deletes files runs no type check
epic: 'Split: a release to install'
type: bug
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-269]
---

## What happens

The commit check (`scripts/typecheck.mjs`) finds the packages to check from the staged files, leaving
out deleted ones (`--diff-filter=ACMR`). Staging only the deletion of `client/src/services/toast.ts`,
which the client's entry exports from, runs no check and the commit passes (T-269's review,
2026-12-28). GitHub's checks catch it after the push.

## What should happen

A deleted file counts as a change to its package, as an edited one does.
