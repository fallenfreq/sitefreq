---
id: T-040
name: '`!important` in a style is lost without a word'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-14
completed:
related: []
---

**`!important` in a style is lost without a word.** The browser drops it when the page reads
a style (`color: red !important` is saved as `color: red`), and the code view's check goes by
property names, so it doesn't say (measured).
