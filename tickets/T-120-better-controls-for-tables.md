---
id: T-120
name: 'Better controls for tables'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-11
completed:
related: [T-028, T-044]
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

## Questions when picked up

- Whether the table itself needs replacing. Probably not: prosemirror-tables, which TipTap's table is
  built on, has `moveTableRow` and `moveTableColumn` (1.8.5), which the editor doesn't offer. New
  controls on the same table leave saved pages as they are.
- TipTap's own ready-made controls (its "Table Node" UI component) are shown for React; whether they're
  free, or exist for Vue, wasn't confirmed.
- What moving does where cells are merged.
- Whether the toolbar's six buttons stay. If they go, so does T-028 (their icons).
- What a table pasted into a cell does (T-044): it writes over the cells, and isn't marked as a paste,
  so the paste notice can't speak for it.
