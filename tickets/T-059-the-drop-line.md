---
id: T-059
name: 'The drop line'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: []
---

**The drop line.** ProseMirror's (StarterKit's dropcursor) goes where the pointer is in the
text, so it can show a different place from where a block lands (a paragraph let go on the top
of another: the line below it, the block above), and nothing shows that a drop is refused. One
place for both would be the app's own line (a new class). A drop over an empty Card (its only
block deleted, or written so in the code view) lands beside it; where the line shows there isn't
measured.
