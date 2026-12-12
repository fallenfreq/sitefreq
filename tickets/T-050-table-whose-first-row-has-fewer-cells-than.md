---
id: T-050
name: 'A table whose first row has fewer cells than the next'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-29
completed:
related: []
---

**A table whose first row has fewer cells than the next** gets the missing cell first, not
last: its text moves a column right (prosemirror-tables' `fixTables`; a shorter later row gets it
last; measured).
