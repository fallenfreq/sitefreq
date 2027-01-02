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
a drag has its own placement (`placeAt`, `client/src/editor/blockDrop/`; a fix of its own). A
picture dragged by itself goes as its handle takes it: let go on the top half of an item's line,
above the list, where pasted it goes in the item Enter makes.
