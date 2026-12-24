---
id: T-042
name: 'The same warning twice on a block'
epic: Editor
type: bug
state: done
priority:
created: 2026-11-14
completed: 2026-12-24
related: []
---

**The same warning twice on a block.** A block whose own style and whose text both have
`color: red` lists the same `prefer-theme-color` warning twice.

Closed as it is (owner, 2026-12-24: only if simple): a colour on text is filed under its block, so
telling the two apart needs a new field through three files.
