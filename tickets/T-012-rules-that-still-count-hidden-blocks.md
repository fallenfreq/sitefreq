---
id: T-012
name: 'Rules that still count hidden blocks'
epic: Layout
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Rules that still count hidden blocks.** A picture that is a box's only child
(`img:only-child`, `slObject.ts`) and a Split's first column with no widths set (`slLayout.ts`)
still count a block hidden at this width. The drag preview of several blocks (`multiSelect.ts`)
loses the space after a shown hide/show block (it's brief).
