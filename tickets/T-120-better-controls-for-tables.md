---
id: T-120
name: 'Better controls for tables'
epic: Editor
type: feature
state: done
priority:
created: 2026-12-11
completed: 2027-01-01
related: [T-028, T-044, T-059, T-355]
---

## Who it's for and the problem

Page builders. A table's only controls are six worded buttons in the toolbar ("+ Row ↑", "Del Col"),
which act on the cell the cursor is in. A row or a column can't be moved or duplicated. The owner
wants the controls other TipTap editors have (2026-12-31), and first asked for another table
extension in place of TipTap's own.

## What it should do

Proposed to the owner, 2026-12-31, to be settled with a clickable mock in the SF system:

- A handle on the row and the column under the pointer. A click opens its menu: add before or after,
  move, duplicate, delete.
- Dragging a handle moves its row or column.
- A + at the table's right and bottom edges adds a column or a row.
- All of it works without dragging or hovering: by keyboard, and on a phone, where the handles show
  for the cell the cursor is in.

## Decided (owner, 2027-01-01, from a clickable trial)

- The same table stays, with controls of our own: TipTap's ready-made ones are for its paid plan, and
  React. Saved pages don't change.
- The handles are bars along the table's edge, drawn by the theme (`sf-drag-handle` with `sf-flush`),
  so they don't clash with the toolbar or the block's own handle, which no longer shows for a row or cell.
- The heading stays the first row or column, whatever is moved there; its menu turns it on or off.
- Cells are merged and split from the toolbar. The toolbar's six worded buttons go, and T-028 with them.
- One line shows where a block, text, a row or a column would land. Where it shows for blocks is T-059.
- Left as they were: rows ticked with "Toggle selection" and moved as blocks; a table pasted into a cell
  (T-044). Dragging into another table is an idea (T-355).
