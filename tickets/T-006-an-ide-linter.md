---
id: T-006
name: 'An IDE linter'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-11-02
completed:
related: []
---

**An IDE linter** (later) checks pages, screens and components written in files, with every
rule that can break there. It's a thin ESLint plugin: its element and CSS rules call the core,
ESLint's Vue and HTML parsers read the code, and ESLint shows the results and holds the
settings. The component store runs it when a component is added. It checks code, so nothing
checks the page as drawn.
