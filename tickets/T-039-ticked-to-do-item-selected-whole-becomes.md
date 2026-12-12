---
id: T-039
name: 'A ticked to-do item selected whole becomes a cursor'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-15
completed:
related: []
---

**A ticked to-do item selected whole becomes a cursor.** TipTap's own tick writes the item anew
(`setNodeMarkup`), which the selection doesn't survive; the lint rule can't reach TipTap's own
writers.
