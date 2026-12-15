---
id: T-105
name: 'A flaky check'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-11-27
completed:
related: [T-177]
---

**A flaky check:** "the editor opens a stored page where its cursor was left" (`app.spec.ts`)
is 1–2px out about 1 run in 100. Likely the font arriving late: the bar grows
88→90px then, and `openSeeded`'s `document.fonts.ready` can resolve before a box asks for its
font (`fontLoaded` in `helpers.ts` waits for one box's).

Measured 2026-12-15, on battery (26–32%, the Mac throttled): WebKit failed it 1 run in 5 on the
last commit and 3 in 5 with T-177's change, whose stylesheet is byte for byte the same, so the
slower machine makes it much more frequent. Errors seen: 2px out once the pictures are in, and
"its line just under the bar".
