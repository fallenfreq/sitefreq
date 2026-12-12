---
name: commit
description: Commit work in this repo - the message rules, staging only your own files, and closing its ticket. Use for every commit, once the owner has asked for one.
---

The rules are `CONTRIBUTING.md`, "Commits". Claude's part:

1. Run `git status` first: another session's changes may be in the tree. Stage hunks as well as
   files by name, never with `git add -A` or `commit -a`.
2. A commit that finishes a ticket closes it (the `tickets` skill).
3. Load Node in the same command as the commit, for the hooks: `eval "$(fnm env)" && git commit …`.
