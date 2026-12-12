---
id: T-071
name: 'Backspace after a quote'
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-01
completed:
related: []
---

**Backspace after a quote** (TipTap's own) puts the cursor at the end of the line
joined to the quote's last line, not where they meet. With code last in the quote, a span in the
line splits it there: the words before it join the code, the rest stay a line in the quote.
