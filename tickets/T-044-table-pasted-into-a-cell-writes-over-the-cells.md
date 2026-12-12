---
id: T-044
name: 'A table pasted into a cell writes over the cells'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-11
completed:
related: []
---

**A table pasted into a cell writes over the cells** from that cell on, and widens the table to
fit, their text gone (prosemirror-tables' paste, as a spreadsheet's; measured; Undo brings them
back). Pasted over selected cells, a table is cut to fit them, the rest gone without a word, or
repeated where they're more (measured).
