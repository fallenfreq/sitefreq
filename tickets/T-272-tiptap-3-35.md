---
id: T-272
name: 'TipTap 3.32.0 to 3.35.3'
epic: Editor
type: chore
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-246, T-271]
---

Every TipTap package together, ProseMirror's versions as they were (T-271).

Two of the commands we have copies of had changed, and the changes are in ours
(`client/src/editor/extensions/blockCommands/`): `splitListItem` no longer deletes the selected text before it
knows the item can be split, and `clearNodes` works through every level of a nested list.

What an author sees:

- Enter with a whole heading in a list item selected keeps the list in one piece.
- A nested list selected whole becomes headings at every level; only the deepest did.
- Backspace at the start of a paragraph under a quote leaves the cursor where the two join, not at the end.
- Delete at the end of a nested list's last item joins the next line to it; it only moved that line in a level.
