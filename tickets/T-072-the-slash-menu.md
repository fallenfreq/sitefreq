---
id: T-072
name: 'The slash menu'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-05
completed:
related: []
---

**The slash menu** (`SlashCommands.vue`):

- **Listen with VoiceOver**, in Chrome and Safari: type `/`, arrow down. Chrome passes the
  highlighted option on (its accessibility tree); what VoiceOver says isn't heard yet. If
  silent, the menu also speaks the highlighted row through `announce()`.
- **Icons**, as the toolbar's Change Type shows beside the same blocks (SfOptionList's slot).
