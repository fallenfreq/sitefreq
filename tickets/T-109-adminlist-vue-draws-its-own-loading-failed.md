---
id: T-109
name: '`AdminList.vue` draws its own loading, failed and empty messages'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-11-14
completed:
related: []
---

`AdminList.vue` draws its own loading, failed and empty messages rather than using
`SfStatusDisplay`, so the same display is written twice.
