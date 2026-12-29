---
id: T-324
name: 'A setting cleared in the Attributes panel closes its box'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-322]
---

## Who it's for and the problem

Page authors. In the Attributes panel, clear a block's style and pause before writing the new one: once
typing stops, the empty style is written as none, so the block has no style, its row goes, and the box
goes from under the cursor, in full screen too. A text setting such as `id` does the same. Found by
reading (T-322's review), older than it.

## What it should do

- A row that's been open in the panel stays until the panel closes, as one just added does
  (`explicitlyAdded`, `ToolbarAttributeEditor.vue`).
