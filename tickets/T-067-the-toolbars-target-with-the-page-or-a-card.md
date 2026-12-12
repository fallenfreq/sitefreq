---
id: T-067
name: "The toolbar's target with the page or a Card selected whole"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: []
---

**The toolbar's target with the page or a Card selected whole.** After Ctrl-A the node path
shows only the page, but the toolbar shows the first block's tools, and a list's buttons change
only that list. A Card selected whole after a deeper crumb was picked keeps its crumb current,
while the list tools act on its first list (`resolveDragHandleTargetFromSelection`,
`dragHandle.ts`).
