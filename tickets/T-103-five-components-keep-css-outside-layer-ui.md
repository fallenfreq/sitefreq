---
id: T-103
name: 'Five components keep CSS outside `@layer ui`'
epic: Small clean-ups
type: chore
state: unstarted
priority:
created: 2026-12-10
completed:
related: []
---

Five components keep CSS outside `@layer ui`, against docs/design-system/components/README.md,
"Writing a component block": `BasicCard.vue`, `MaterialIcon.vue`, `ToolbarColorControl.vue` and
`AdminCollectionsView.vue` (small scoped rules), and `TiptapEditor.vue`'s unscoped editing-area
styles, which need a check in the editor that they still apply once in the layer.
