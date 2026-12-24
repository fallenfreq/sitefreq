---
id: T-030
name: "A new page's name counts as an unsaved edit"
epic: Editor
type: feature
state: done
priority:
created: 2026-11-28
completed: 2026-12-24
related: []
---

**A new page's name counts as an unsaved edit**: leaving the editor after typing only a new page's
name didn't ask "Leave without saving?", and the name was lost, as it is kept only by the page's
first Save. Now leaving asks, and the badge shows (owner, 2026-12-24: only if simple). A stored
page's rename saves at once, so it isn't counted.
