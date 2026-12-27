---
id: T-274
name: 'The browser checks on GitHub'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-229, T-257]
---

## What happens

GitHub runs lint, formatting, the build, the type checks, the quick tests and the packing for every branch
pushed (`.github/workflows/checks.yml`), but not the browser checks (`pnpm test:ui`). Those run only on a
maintainer's own machine, so a push can reach main with one failing. A full run is about 1,800 checks: 13 to 25
minutes on the owner's Mac, which it takes over, and two at once make checks fail for want of time.

## What should happen

A branch's browser checks run on GitHub, in Chrome and WebKit, and main takes a commit only once they've passed.

## To settle first

- **Time:** split across several machines (Playwright's shards), so that a push doesn't wait long.
- **Cost:** the repository is public; check what GitHub gives such a one.
- **Linux:** it draws text and controls differently from a Mac, so checks that measure may differ, and WebKit there
  is further from Safari.
- **Checks that fail now and then:** each would hold up a push. T-257 (the contrast check) comes first.
- **Whether every push runs all of them**, or a push of only tickets and docs runs none.
