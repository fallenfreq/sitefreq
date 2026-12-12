---
id: T-068
name: 'A chosen list that changes kind leaves the choice'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: []
---

**A chosen list that changes kind leaves the choice.** A list chosen with Toggle selection, then
changed to or from a to-do list by the keys or the slash menu, drops out of the blocks chosen:
`changedInPlace` (`multiSelect.ts`) doesn't count a list written anew.
