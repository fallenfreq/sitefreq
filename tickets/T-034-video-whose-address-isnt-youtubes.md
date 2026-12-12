---
id: T-034
name: "A video whose address isn't YouTube's"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-10-29
completed:
related: []
---

**A video whose address isn't YouTube's** shows nothing: TipTap writes its iframe without the
address, so a copy has none, and nor does the code view's code, so an edit there loses it. A
paste or the code view brings one in: the code view's check counts the address as kept, as the
page reads it (measured).
