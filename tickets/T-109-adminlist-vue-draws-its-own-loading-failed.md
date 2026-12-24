---
id: T-109
name: 'Admin lists say loading, failed and empty with `SfStatusDisplay`'
epic: Small clean-ups
type: chore
state: done
priority:
created: 2026-11-14
completed: 2026-12-24
related: []
---

**Admin lists say loading, failed and empty with `SfStatusDisplay`**: `AdminList.vue` drew its
own copies of the three messages, so the same display was written twice, a size smaller than the
site's other pages. It now shows `SfStatusDisplay`, keeping each list's words through its
`message`, at the normal text size (owner, 2026-12-24). The words reach it through a required
`emptyMessage` on `AdminList`, in place of its empty slot.
