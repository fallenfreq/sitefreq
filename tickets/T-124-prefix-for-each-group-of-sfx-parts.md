---
id: T-124
name: 'A prefix for each group of `--sfx-` parts'
epic: Ideas, not decided
type: idea
state: done
priority:
created: 2026-12-04
completed: 2026-12-16
related: [T-185]
---

**A prefix for each group of `--sfx-` parts.** They fall in three groups
(`docs/README.md`, "The design system's docs"): read by the app from any root
theme, kept to itself by the fixed CSS, and our root theme's own. One prefix hides which.

**Settled by T-185** (owner, 2026-12-16): the parts a theme declares are generated as `--sfp-`,
the theme's class, then the part's name; the fixed CSS keeps `--sfx-`; the spec's parts (the
layout channels and the three the app reads) keep their names.
