---
id: T-060
name: "Paste and blocks that don't fit"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: []
---

**Paste and blocks that don't fit.** Paste fits what's pasted its own way, not checked against
the drop's cases (`multiSelect.ts`, `whereBlocksGo`): a list item into an item's text, a
heading at an item's start. Outside a list, a list item selected whole gets a new list around
it, of the first kind that can hold it, so a numbered item becomes a bullet (ProseMirror's own
fitting).
