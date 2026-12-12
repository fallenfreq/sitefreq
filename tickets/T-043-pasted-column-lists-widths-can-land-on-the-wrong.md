---
id: T-043
name: "A pasted column list's widths can land on the wrong columns"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-29
completed:
related: []
---

**A pasted column list's widths can land on the wrong columns.** TipTap reads a cell's width
from the `<col>` at the cell's place in its row, not its column, and from any `colgroup > col` in
its table, an inner table's too (`parseColwidth`, extension-table): after a merged cell, in a
short first row, in a table in a table. The code view's check goes by names, so it can't tell
(measured).
