---
id: T-053
name: "A table cell's alignment"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**A table cell's alignment** is also its own `align` attribute: taking `text-align` out of the
cell's `style` alone leaves it aligned. A cell aligned by its setting alone (pasted as
`align="center"`, or from a saved page) gets `text-align` in its own style too once copied or
through the code view.
