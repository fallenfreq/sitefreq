---
id: T-009
name: 'Names when the component store comes'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-10-04
completed:
related: []
---

**Names when the component store comes** (decided, not designed). Saved pages keep only a
block's ID; its name is looked up only where it's shown, in one place (`nodeRegistry.ts`), and
every place that names a block shows that name. To decide with the store: a `name` on each
component (the store's planned field) beside the site's alias, and where each shows (two
components can share an author's name; the alias is unique on the site).
The picker's rows are told apart by their label (`ToolbarNodePicker.vue`), which two components
named alike would break: key them by type. A site's alias (the tag the page writes) can't hold
a `.` or `#`: the validator's page reader reads `my-card.v2` as `my-card` wearing `v2`, as
hastscript reads a tag as a selector.
