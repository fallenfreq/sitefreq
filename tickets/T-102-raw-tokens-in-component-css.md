---
id: T-102
name: 'Raw tokens in component CSS'
epic: Theme and classes
type: chore
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Raw tokens in component CSS.** A few components still read colour tokens directly
(`rgb(var(--sf-…))`), the escape hatch. Move each to vocabulary classes (`sf-variant-*`,
`sf-on-*`, `sf-depth-*`) once the right class exists, one component at a time; not to utility
classes, which are for content authors.
