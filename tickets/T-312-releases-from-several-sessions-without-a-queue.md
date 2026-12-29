---
id: T-312
name: 'Releases from several sessions without a queue'
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-206, T-274, T-299, T-313]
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

## Decided (owner, 2026-12-28)

- **One lane onto `main`**, as parallel AI agents usually work: no session pushes `main` itself; each
  runs `pnpm land`, and the turns go one at a time, first come first served, on this machine (a
  queue in the git folder). A turn rebases the work onto the newest `main` in the lane's own
  worktree, makes the release if asked (`pnpm land -- minor --rc`), waits for the checks on a
  `land/main/<commit>` branch, then moves `main`. A conflict goes back to the session. The version is
  worked out in the turn, so two releases can't clash, and T-206's rule (a change to what themes
  can use lands with its release) stays. Researched: claude-code-merge-queue's `land` (its queue's
  design borrowed, MIT), the "single-lane" orchestrators, an integration-lead session (not chosen).
  GitHub's merge queue needs an organisation's repo, and releases would still clash there.
- **Our own tool, generic**: `@sitefreq/land`, so Somefreq's `rc` branch (its staging ticket, 2026-12-28) is a second kind of
  lane, rebuilt from its `main` with the pre-release installed; `rc` always runs the newest one.
  Somefreq's side is that ticket's. Changed (T-313, 2026-12-29): a site's staging follows Sitefreq
  through Renovate instead, so the replace lane has no user; keeping it is the owner's call.
- **Its first version comes in a pre-release**, though npm then makes that its `latest` until the
  real release: nobody installs it without a version (owner).
- The plan and its review: `~/cfp-stack-parked/t312-plan.md`.
