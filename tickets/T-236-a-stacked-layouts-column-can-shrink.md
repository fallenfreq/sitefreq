---
id: T-236
name: "A stacked layout's column can shrink"
epic: Layout
type: bug
state: done
priority:
created: 2026-12-25
completed: 2026-12-26
related: [T-230, T-235]
---

**Who it's for and the problem.** Page authors and the app's own screens. Something wider than its
column (a table, a code block's long line) in a box in any layout that has stacked on a phone pushes
the whole page sideways instead of scrolling in its own box: the stacked column is `1fr`, which can't
get narrower than what's in it (the well-known grid "blowout"). `sl-columns`' own equal columns
already can (`minmax(0, 1fr)`). Found reviewing T-230 (2026-12-25), whose admin lists sit in a split:
measured at 390px, a six-column table in a scroll area in a card on a stacked split's side widened
the page to 992px, and with `minmax(0, 1fr)` stayed in its 390px page and scrolled. A wrapper inside
the side can't fix it: what decides is the side (the grid's item) and its column, which the collapse
rule sets. The owner agreed to fix it before T-230's build (2026-12-25).

**What it should do.** The one column of a layout that has stacked can get narrower than what's
in it, as `sl-columns`' own equal columns can.

**Side by side stays as it is (owner, 2026-12-25).** The first plan also made a split's flexible
side and a Split block's sides able to shrink. Its review measured what that breaks: in a 358px split
whose first side holds a long sentence, the second side went from 54px to 0, and a Split block's
side no longer gives way to a long word in the other. No one default serves both, so side by side a
split's columns, and the Columns block's (`repeat(N, 1fr)`), still widen to fit what's in them.
Where that matters, the split writes its own widths (`--sl-template: auto minmax(0, 1fr)`), as
T-230's side nav will; a scroll area placed directly in a side already shrinks. The spec states
this. Look again only if authors meet it.

**Accepted limit.** A stacked layout no longer gives a box sized by what's in it (a table cell, a
split's first side) a narrowest width: squeezed hard, such a box can get narrower than the layout's
content, which then spills. With room, the box is as wide as before (the T2 check).

## Plan (2026-12-25)

- `api/src/domain/generateCss.ts`, the collapse layer: a stacked grid layout's one column becomes
  `minmax(0, 1fr)`.
- Spec (`docs/design-system/essentials/layout.md`, "A column narrower than what's in it"): which
  columns can get narrower than what's in them, that what's wider spills or, in a scroll area,
  scrolls, and how to write a width that can.
- Layout check, its cases on `/editor?seed=tests` (S2 a Split block, S3 a split, each stacked,
  holding a box holding a wide box in a scroll area): the split stays in the page and the scroll
  area scrolls. Fails before the change.
- No release: nothing themes can use changes (`pnpm test` would say).
