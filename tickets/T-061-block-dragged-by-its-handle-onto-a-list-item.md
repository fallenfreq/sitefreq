---
id: T-061
name: 'A block dragged by its handle onto a list item'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-31
completed:
related: []
---

**A block dragged by its handle onto a list item** becomes a second line of the item, under its
line, where pasted it goes in as copied lines do (a line an item, a list nested):
the handle has its own placement (`dropBlocks`, `multiSelect.ts`; a fix of its own). A
picture dragged by itself goes where ProseMirror drops a block, between blocks
(`dropPoint`): at an item's start, above the list, where pasted it goes in the item Enter makes.
