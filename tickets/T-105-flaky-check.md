---
id: T-105
name: 'A flaky check'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-11-27
completed:
related: []
---

**A flaky check:** "the editor opens a stored page where its cursor was left" (`app.spec.ts`)
is 1–2px out about 1 run in 100. Likely the font arriving late: the bar grows
88→90px then, and `openSeeded`'s `document.fonts.ready` can resolve before a box asks for its
font (`fontLoaded` in `helpers.ts` waits for one box's).
