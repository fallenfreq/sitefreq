---
id: T-049
name: "Paste puts blocks where Move wouldn't"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-11
completed:
related: [T-060]
---

**Where it came from** (owner, 2026-12-11): "When using select and place, we don't allow to place in
some places but paste will paste in those will it? And should it?" Nothing had gone wrong for an
author. It stays open as the place to note a paste that does, with what the author was doing.

**A paste rule changes only for a real case** (owner, 2027-01-02). TipTap is widely used with
ProseMirror's own paste, and a paste can be undone. Read the rules below first (in code,
`copyAndPaste.ts`): what looks wrong may be one of them.

**The rules** (agreed 2026-10-30 and 31, but the last, which is the table tool's own). A drop follows them
too, except a block dragged by its handle, which goes where its line shows.

1. Words from one line are text: they don't bring the heading, list or quote they came from.
2. Several lines, or a whole block, keep what they are.
3. The box around copied text stays behind: lines copied from inside a Card don't bring the Card.
4. Text joins the line it's pasted in, which keeps its kind and settings.
5. Lines and blocks go above the line with the cursor at its start, below it at its end, and in its middle
   between its halves, split as Enter splits it.
6. On an empty line, they take its place, never that of what holds it (a Card, a quote, a list).
7. Over a block selected whole, they replace it; text becomes a plain line.
8. In a list, a plain line becomes an item and copied items join the list. Anything else (a heading, a
   picture, a table, a list copied whole) goes under the item's line. Outside a list, an item copied
   whole goes in a list of its own, of the kind it came from (2027-01-02; a numbered one became a bullet).
9. In code, text and lines go in as plain text.
10. In a table, copied cells fill the cells from where they're pasted.

**Measured** (2027-01-02, Chrome, 13 kinds of copy in 25 kinds of place):

- At a cursor, no: a block copied whole goes where the rules say, and every kind of place tried takes
  it. Under an item's line, where Move would put it beside the list, is rule 8.
- Over a list item selected whole, yes: a picture, say, can't replace it with Move, and pasted it does,
  splitting the list. That's rule 7.
- No rule covers table cells copied and pasted outside a table, so ProseMirror places them. All of a
  table's cells on a Card's only line, empty: the table takes the Card's place. Some of them on an empty
  line: it stays, above the table. In the middle of an item's words: the second half is a second line of
  the item, not an item. Left as it is: no author has met it, and Undo brings the Card back.

**Numbered items becoming bullets** (T-060). Bullets and numbered items are one kind of item, and only
their list says which, so one taken out of its list alone becomes a bullet. Every other part (a to-do item,
a row, a cell) has one kind of home. Fixed (2027-01-02): one copied takes its list's kind with it, and
one moved or dragged gets a new list of the kind it came from (`inNew`, `multiSelect.ts`).

Where the two land differs on purpose: a paste, or words dragged, go in at a place in the text, so a
line can split; Move, and a block dragged by its handle, go between blocks, so none does.

- Accepted: a numbered item and a bullet moved together go in one new list, of the first one's kind.
- Accepted: one pasted over all the words of a list with two or more items is a bullet, as the list goes too.
- An item dragged in from another window lands where the line shows, by rules 5, 6 and 8. It went beside
  the block there (tried in one window only).

If the cells do need a fix: outside a table, they'd go in as a table of their own, as a block copied
whole does, where paste and drop share the rule (`howToPut`). Not where the copy is made: a drag reads
that too, and cells dragged into another table would become a table inside a cell.
