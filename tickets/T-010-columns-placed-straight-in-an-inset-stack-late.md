---
id: T-010
name: 'Columns placed straight in an inset stack late'
epic: Layout
type: bug
state: unstarted
priority:
created: 2026-10-02
completed:
related: [T-134]
---

**Columns placed straight in an inset stack late.** An inset holding a collapsing layout as
its own item is the box that layout measures, but the inset's margins are grid tracks, so the
layout measures wider than the line by both margins. It happens in every inset (the page
shell, a card, a band), to the Columns block too. There's no one-line fix: no box is as wide
as the line. Agreed as fine for now; until then, put the columns in a stack
(responsive.md, "Which box is the container"). The validator's
`no-collapse-straight-in-columns` leaves it out. `line.spec.ts` has no case for it yet.
Collapse by a layout's own width (T-134) would fix it too.
