---
id: T-312
name: 'Releases from several sessions without a queue'
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-206, T-274, T-299]
---

Several Claude sessions work on Sitefreq at once, but only one can release at a time. A release is a
commit that sets every version, so two made from the same `main` clash: whoever lands second has to
rebase and make the release again. A push to `main` must also follow its branch checks, about 5
minutes, plus watching the publish. So while one session pushes a release, the others are told to
hold off pushing and releasing (2026-12-28, T-299: about 30 minutes, with the owner relaying "tell
them" and "let them know when you're done").

The owner sees it as a process problem first, not necessarily the repo's. What to fix: no session
waits on another's release, and the owner doesn't pass messages between them.

How others handle it, to weigh when this is picked up:

- **Changes and releases kept apart** (Changesets, release-please): each change records the kind of
  bump it needs, and one release step later turns them all into the version commit. Nobody's change
  holds a version, so nothing clashes. Here a change to what themes can use must be released in the
  same commit (the release record's test, T-206), which this would have to question.
- **One releaser**: sessions land their work on `main` without releasing, and one session (or a
  scheduled job) makes the releases and pushes, in batches. That matches how pushes already go in
  batches.
- **A merge queue**: GitHub queues the pushes to `main` and checks each one on top of the last, so
  nobody watches for `main` moving.
