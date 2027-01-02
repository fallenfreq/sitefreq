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

**Where it came from** (owner, 2026-12-11): "When using select and place, we don't allow to place in
some places but paste will paste in those will it? And should it?" Nothing had gone wrong for an
author. It stays open as the place to note a paste that does, with what the author was doing.

**A paste rule changes only for a real case** (owner, 2027-01-02). The rules (`copyAndPaste.ts`) were
agreed on 2026-10-30 and 31, TipTap is widely used with ProseMirror's own paste, and a paste can be
undone. So read the rules first: what looks wrong may be one of them.

**Measured** (2027-01-02, Chrome, 13 kinds of copy in 25 kinds of place):

- At a cursor, no: a block copied whole goes where the rules say, and every kind of place tried takes
  it. Under an item's line, where Move would put it beside the list, is the rule for lists.
- Over a list item selected whole, yes: a picture, say, can't replace it with Move, and pasted it does,
  splitting the list. That's the rule too: what's pasted replaces a block selected whole, text as a
  plain line.
- No rule covers table cells copied and pasted outside a table, so ProseMirror places them. All of a
  table's cells on a Card's only line, empty: the table takes the Card's place. Some of them on an empty
  line: it stays, above the table. In the middle of an item's words: the second half is a second line of
  the item, not an item. Left as it is: no author has met it, and Undo brings the Card back.

If the cells do need a fix: outside a table, they'd go in as a table of their own, as a block copied
whole does, where paste and drop share the rule (`howToPut`). Not where the copy is made: a drag reads
that too, and cells dragged into another table would become a table inside a cell.
