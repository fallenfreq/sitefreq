---
id: T-360
name: Root's pinned-part decorations
epic: Layout
type: bug
state: started
priority:
created: 2027-01-02
completed:
related: [T-343, T-358]
---

**A cell pinned two ways gets a small square for a shadow.** Root draws a pinned part's shadow as
one strip just outside it (its `::after`), so a cell wearing `sl-pin-top` and `sl-pin-left` (the
top-left heading of a table with a pinned heading row and column) gets both strips' properties on
one decoration: a square, neither strip. There since pinning came in.

Strips are used so a pinned column's shadows meet edge to edge (a shadow on each cell blurs past
its ends and doubles at every row line). A corner is one cell, so it could take two shadows on the
box itself (one below, one beside), each while content passes under on its side, overlapping the
strips only slightly where they meet. Or its two decorations, as a table has no gap to cover.

**A boundary line beside the gap cover.** Root places a pinned part's gap cover and shadow strip
from its inner edge (absolute positions start at the padding box), so on a part wearing
`sf-boundary-*` on the side facing the content they sit 1px over the line: while content passes
under, the cover hides the line and the gap's last pixel shows. Only in a layout with a gap (a
table has none); at rest nothing is drawn. The shadow already sat over the line before the cover.

Needed before or with the Theme states grids becoming tables, the first table pinned both ways.

**Fault 1 fixed (2027-01-02):** a corner heading was hidden under the cells pinned one way, as every
pinned part had one layer and the page's order decided. Now the layers go by how a part is pinned (top
and bottom over left and right, both ways over both), each scroll area keeps its layers to itself, and a
frame's decorations are drawn over its scroll area. Root's corner keeps its beside strip (both sides'
strips shared one decoration, the winner picked by the stylesheet's alphabetical order), and the cells
pinned across give the shadow below it. Plan and reviews: ~/cfp-stack-parked/t360/plan.md.

**Row shift and corner shadow fixed (2027-01-02):** the heading row shifted one column right while content
passed under it: Chrome and WebKit lay out a row's `::before` as a table cell before its first, even placed
absolutely, and Root's gap cover was one. A row's `::after` (Root's shadow strip) is a cell after its last,
empty and as wide as the gap between cells (none in the reset), which moves no cell into another column
(measured: uneven rows, colspan and rowspan, caption and row groups, a stretched table); a `thead`'s are
harmless too. So the fixed CSS draws no `tr::before`, for every theme. And a table's row (heading or totals)
is pinned whole, as its `<tr>`: one box, so its shadow runs its whole length and stays put under the corner,
where cells pinned one by one can't share it between the corner and the cells sliding under without it
sliding in or doubling. A row with cells pinned top or bottom gets a suggestion (`prefer-pinned-row`); a
heading column has no element of its own, so its cells stay pinned one by one. Pinning a `<thead>` isn't
offered: the editor reads a table's rows without their row groups.

**Still to do:** fault 2 (for the owner); the Theme states page's grids as tables (from T-358).
