---
id: T-345
name: Use sf-cell where it's true
epic: Theme and classes
type: chore
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-338]
---

**Use `sf-cell` where it's true.** T-338 added `sf-cell`, a cell of a table or grid that its
element doesn't say, which the theme spaces like a `td`. Find every place that lays out cells
without a table, have each wear `sf-cell` (or become a real table), and remove the component CSS
that now gives them the room the theme should: padding, margins and spacing that don't follow the
theme.

- The Theme states grid's pinned row and column headings get their room from their own padding
  and negative margins. A review suggested a real `<table class="sf">` with pinned `th.sf`, its
  card outside the scroll area. A corner heading pinned to two edges then comes first and must be
  drawn above those pinned to one: whether the shared layout CSS does that is its own question.
- Look for others in the app's components (rows of label and value, grids of settings).
