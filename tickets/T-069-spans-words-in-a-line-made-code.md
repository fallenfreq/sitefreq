---
id: T-069
name: "A span's words in a line made code"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-01
completed:
related: []
---

**A span's words in a line made code.** Making the line a code block, or joining it to one with
Backspace or Delete, deletes a span in it with its words, where bold keeps them: ProseMirror
deletes an inline node a block can't hold (`clearIncompatible`), and only a patch reaches it.
Rare, and Undo brings them back (not worth a patch). If it's ever wanted:
keep all the text, and warn that the span's look and settings go. A span's words aren't always
words (an icon's are its name).
