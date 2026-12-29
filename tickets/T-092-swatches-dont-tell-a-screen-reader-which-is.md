---
id: T-092
name: "Swatches don't tell a screen reader which is picked"
epic: Theme and classes
type: bug
state: done
priority:
created: 2026-12-04
completed: 2026-12-29
related: [T-117]
---

**Swatches don't tell a screen reader which is picked** (no `aria-pressed`,
`ColorPicker.vue`).

Closed as part of T-117 (owner, 2026-12-29): the colour picker's rows are pick-one rows, which
T-117 makes radios, not toggles marked pressed. Still true until T-117 is done.
