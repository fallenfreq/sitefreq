---
id: T-261
name: "A box in a side-by-side column can't reach its outer edge"
epic: Layout
type: feature
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-235]
---

**Who it's for and the problem.** Page authors. While a layout such as a split or Columns sits
side by side, a box in it stays in its column: a picture in a two-column section can't reach the
screen's edge on its outer side. Once the layout has stacked, T-235 lets it reach both edges.

**What it should do.** Let a box in an outer column reach the inset's edge on its outer side only,
keeping the gap on the inner side: a left column's picture reaches the left edge, a right column's
the right. A middle column (three or more) has no outer side, so its box stays put. Once the
layout stacks, it reaches both edges, as T-235 has it. Builds on T-235's rule; settle it after
that ships.
