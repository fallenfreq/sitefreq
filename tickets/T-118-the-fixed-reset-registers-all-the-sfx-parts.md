---
id: T-118
name: 'The fixed reset registers all the `--sfx-` parts'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-04
completed:
related: []
---

The fixed reset (`reset.ts`) registers all the `--sfx-` parts, our root theme's own among
them, so every site gets them whatever its root theme. Harmless on another root, but they're
our root theme's code in the layer every site shares; they belong with the root theme.
