---
id: T-286
name: A commit that only deletes files runs no type check
epic: 'Split: a release to install'
type: bug
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-269, T-285]
---

## What happened

The commit check (`scripts/typecheck.mjs`) found the packages to check from the staged files, leaving
out deleted ones (`--diff-filter=ACMR`). Staging only the deletion of `client/src/services/toast.ts`,
which the client's entry exports from, ran no check and the commit passed (T-269's review,
2026-12-28). GitHub's checks would have caught it
after the push.

## What changed

The commit check looks at every package's files as they are on disk (T-285), so a deleted file counts as
an edited one does.
