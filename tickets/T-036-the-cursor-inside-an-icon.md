---
id: T-036
name: 'The cursor inside an icon'
epic: Editor
type: bug
state: done
priority:
created: 2026-11-20
completed: 2026-12-27
related: [T-255]
---

**The cursor inside an icon.** A click just after an icon, or the arrow keys in Chrome, put the
cursor inside it, at its end (measured). From there, in Chrome, Shift and an arrow move the
browser's selection but not the editor's, so a copy is the browser's own (its computed styles,
measured).

Gone with T-255: an icon is one thing with nothing inside it, so the cursor stays beside it.
