---
id: T-059
name: 'The drop line'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-21
completed:
related: [T-120]
---

**The drop line.** ProseMirror's (StarterKit's dropcursor) goes where the pointer is in the
text, so it can show a different place from where a block lands (a paragraph let go on the top
of another: the line below it, the block above), and nothing shows that a drop is refused. One
place for both would be the app's own line (a new class). A drop over an empty Card (its only
block deleted, or written so in the code view) lands beside it; where the line shows there isn't
measured.

**Blocks side by side** (owner, 2027-01-01; measured the same day in `sl-columns` and `sl-cluster`, in
Chrome): the line is drawn flat, through the middle of a block or under it, never upright between two.
The drop is wrong there too: it goes by the top and bottom half of the block under the pointer, as for
blocks in a stack, not by its left and right. Let go in the gap between the second and third of three
blocks, a block lands after the third. Where blocks sit side by side, the line should be upright
between the two it would go between, and the drop land there.

How the line looks is settled (T-120): one look for blocks, text and a table's rows and columns.
