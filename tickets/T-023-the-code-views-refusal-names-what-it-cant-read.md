---
id: T-023
name: "The code view's refusal names what it can't read, not the right form"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-10
completed:
related: []
---

**The code view's refusal names what it can't read, not the right form.** A box pasted as a
code file writes it (`<div class="sl-bleed">`) gets "The page can't read `<div class="sl-bleed">`
in this code.", where the rule is a refusal says the page's own form (`<div data-container>`).
The docs' examples are written as code files, so a page builder meets this.
