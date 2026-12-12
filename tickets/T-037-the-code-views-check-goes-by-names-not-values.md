---
id: T-037
name: "The code view's check goes by names, not values"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-27
completed:
related: []
---

**The code view's check goes by names, not values.** An attribute the page writes with a value
of its own (a video's `autoplay`, `loop`), or reads but can't take (`<ol start="x">`, written as
`start="NaN"`; `<td align="justify">`; `<col width="50%">`, read as 50 pixels), isn't refused;
nor is an option typed into a video's address (`autoplay=1`), which the page writes again its
own way.
