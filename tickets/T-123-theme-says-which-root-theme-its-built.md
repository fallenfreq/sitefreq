---
id: T-123
name: "A theme says which root theme it's built on"
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-12-04
completed:
related: []
---

**A theme says which root theme it's built on.** A site can swap its root
theme, and a theme built on ours relies on its `--sfx-` parts, so on another root it breaks
quietly. Nothing records the pairing today (`isRoot` is only a flag). WordPress's child themes
name their parent (`Template:`), and the site refuses a child without it.
