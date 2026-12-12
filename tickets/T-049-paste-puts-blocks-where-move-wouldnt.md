---
id: T-049
name: "Paste puts blocks where Move wouldn't"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-11
completed:
related: []
---

**Paste puts blocks where Move wouldn't** (read in the code, not measured): blocks that don't
fit where they're pasted get ProseMirror's fitting, which can wrap or change them (drop one too,
but none today: every kind of block fits in every kind of place, measured), where Move puts them beside the nearest block that holds them, or nowhere (`whereBlocksGo`). The line
splitting at the cursor stays, as in every editor. Only by paste calling Move's rule itself, not
a second copy of it kept in step. Measure where the two differ first.
