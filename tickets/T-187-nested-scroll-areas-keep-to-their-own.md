---
id: T-187
name: 'Nested scroll areas keep to their own pinned elements'
epic: 'Theme and classes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-185]
---

## Who it's for and the problem

When one scroll area holds another, the two affect each other through their pinned elements: an
inner pinned column picks up the outer area's edge shadow, and the outer area loses its padding
and fade at an edge because of a pinned element in the inner one. Documented as a rare limit
(docs/design-system/essentials/scroll-areas.md, "Caveat — nested scroll areas"), kept by T-185 (P7) as it is.

## What it should do

Each scroll area's looks reach only its own pinned elements. Checked 2026-12-15:

- "Inside" (a pinned element in a scroll area with hidden content): in Chrome,
  `@scope (.sf-is-overflow-right) to (.sl-scroll-x)` reaches the outer area's pinned element and
  not the inner one's. Safari 17.4 not yet checked. The generator would write the inside shape
  this way.
- `:has()` (an edge holding a pinned element, in the theme and the fixed CSS's padding) has no
  lower boundary in CSS; no fix known yet.
