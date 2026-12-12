---
id: T-134
name: "Collapse by a layout's own width"
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**Collapse by a layout's own width.** Layouts that work out their columns from their own width
(`docs/design-system/maintainers/references.md`, "Layouts that switch by their own width") would
stack without a container query. Plain blocks and component blocks would stack alike, bleeding or
not, and most of the collapse layer's measuring boxes would go (boxes sized by their content, the
popover exceptions). It must keep `sl-row` (so the grid version, not flex), gaps, and container
queries for hide and show. Grid maths alone gives only equal columns and can't express a split.
