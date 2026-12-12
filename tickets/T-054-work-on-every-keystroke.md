---
id: T-054
name: 'Work on every keystroke'
epic: Editor
type: chore
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Work on every keystroke.** The scroll hint (`ToolbarScrollHint`) reads where the node path
sits after every change, which makes the browser lay out the page there and then (1–2 ms a
letter, the biggest single item; not looked into). Why an arrow press is two changes isn't
looked into either. TipTap tells everything that reads the editor about each change twice; it's
TipTap's design.
