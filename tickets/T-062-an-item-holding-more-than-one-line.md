---
id: T-062
name: 'An item holding more than one line'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-31
completed:
related: []
---

**An item holding more than one line.** Its second line, copied by its text from inside the
first, becomes an item of its own when pasted in a list, not a line of the item the first line
joins (`copyAndPaste.ts`, `putInList`). Pasting at its second line splits the item as Enter
does, a block copied whole too (kept for now).
