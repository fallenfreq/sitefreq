---
id: T-242
name: 'A wide table widens a side-by-side split'
epic: Ideas, not decided
type: idea
state: done
priority:
created: 2026-12-26
completed: 2026-12-29
related: [T-236]
---

**Who it's for and the problem.** Page authors. Something wide (a table, a code block's long line) in a
scroll area, with another box around that, in one side of a side-by-side Split or Columns block pushes
the page sideways instead of scrolling: the blocks' columns are `1fr`, which can't get narrower than
what's in them. Measured in Chrome on 2026-12-26, in a 1280px page: a half-and-half Split block with a
3200px box in one side drew its sides 29px and 3200px wide. Stacked, it's fixed (T-236).

**Only an idea** because an author already has two ways round it, and no one is known to have met it:

- Put the scroll area directly in the side, with no box around it.
- Write the block's own widths in its inline style: `--sl-template: minmax(0, 1fr) minmax(0, 1fr)` on a
  Split block, `--sl-cols: repeat(2, minmax(0, 1fr))` on Columns. Tried the same day: both sides were
  632px, the wide box scrolled, and the style was kept in the page's HTML.

**What not to do again.** T-236 first made every split's flexible side able to shrink. In a 358px split
with a long sentence in its first side, the second went from 54px to 0, and a Split block's side would
no longer give way to a long word in the other. No one default serves both.

**If authors do meet it.** First, an example of the second way in the docs. If that isn't enough, a
choice on the two blocks that a side can get narrower than what's in it, off unless it's picked.

Closed (owner, 2026-12-29): not work, as authors have both ways round it, and no lint rule or new
docs are needed. Lint checks Sitefreq's own code, not pages, and the editor's page checks read HTML,
not the widths it's drawn at. The layout spec already says both ways
(docs/design-system/essentials/layout.md, "A column narrower than what's in it"). Reopened as a new
ticket if an author meets it.
