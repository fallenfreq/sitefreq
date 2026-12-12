---
name: committing-changes
description: Commits work in this repo - checks for other sessions' changes, stages only its own files and hunks. Use when the owner asks for a commit.
when_to_use: Requests like "commit this", "commit it", "commit the fix".
---

The rules are `CONTRIBUTING.md`, "Commits". Claude's part:

1. Run `git status` first: another session's changes may be in the tree. Stage hunks as well as
   files by name, never with `git add -A` or `commit -a`.
2. Load Node in the same command as the commit, for the hooks:
   `eval "$(fnm env)" && git commit …`.
