---
id: T-059
name: 'The drop line'
epic: Editor
type: bug
state: done
priority:
created: 2026-10-21
completed: 2027-01-02
related: [T-061, T-065, T-120, T-359]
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

**Built (2027-01-02, `client/src/editor/blockDrop/`).** The line and the drop ask one place where
something let go goes, from the boxes on the screen: the nearest block to the pointer, and the half of
it the pointer is in, left or right where blocks lie side by side, top or bottom where they're
stacked. No line means it goes nowhere. What a person meets that's new:

- A Card's side padding, in a row of Cards, is beside it, so a Card can go first or last.
- The toolbar, the handle and the table's controls step aside during a drag, but not while one is used.
- A copy is made with Ctrl on Windows and Linux (Option on a Mac), decided on letting go.

Accepted: a block alone in columns or a cluster shows a flat line; something from another page can't
be read until it's let go, so its line can differ from the drop; a picture that finishes uploading
inside the very block being dragged can spoil that drop. Left: the owner tries it, with a real
Option-drag (T-065), and then it goes live.
