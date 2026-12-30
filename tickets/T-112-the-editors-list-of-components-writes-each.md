---
id: T-112
name: "The editor's list of components writes each component's settings and their defaults again"
epic: Small clean-ups
type: chore
state: done
priority:
created: 2026-11-10
completed: 2026-12-30
related: [T-003]
---

The editor's list of components (`editorComponents.ts`) writes each component's settings and
their defaults again (a Stack's `align`, `'stretch'`, is in `LayoutStack.vue` too). A built
component keeps its settings and their defaults as data (compiled), so the list
could take them from the component; the choices a setting offers are only in its type.

Part of T-003, which reads a component's settings, choices included, from its types: close them together.
