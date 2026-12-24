---
id: T-073
name: "The map's place suggestions are placed by SfPopover, which sites may import"
epic: Editor
type: chore
state: done
priority:
created: 2026-12-03
completed: 2026-12-24
related: []
---

**The map's place suggestions are placed by SfPopover, which sites may import**: the
suggestions under the map's search were placed by hand (`GoogleAutocomplete.vue`, absolute,
`z-index: 1`). SfPopover, which the editor's slash menu uses, is now in the platform's public
entry and docs/site-reference.md, so its props are a promise to sites, and the suggestions use
it: under the field, over the map and everything else (owner, 2026-12-24).
