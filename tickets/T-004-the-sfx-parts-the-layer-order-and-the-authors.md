---
id: T-004
name: "The `--sfx-` parts, the layer order and the author's layout sizes as data"
epic: Bigger work
type: chore
state: unstarted
priority:
created: 2026-12-09
completed:
related: []
---

**The `--sfx-` parts, the layer order and the author's layout sizes as data**, as the class and
token lists are. Each part once, with what it says, who sets and reads it, and its group (spec,
root theme, the fixed CSS's own); each page's table made from it by group, and the guard's
allowed parts (`test/themeDocs.mjs`) and the reset's registered lists too. A part the theme
editor comes to use changes its group, not its page (as Node's stability index and API
Extractor's release tags: one entry, a status on it). The layer order is typed in three places
(the generator's header, the app's `main.css`, `cascade-layers.md`); only the page's names are
checked against `main.css`'s, not their order or the header: one list, the header and the page's line made from it, and a check that `main.css`'s
copy matches, as plain CSS can't import it. The layout sizes an author sets (`--sl-measure`,
`--sl-min`, `--sl-cols`, `--sl-template`, `--sl-cover-min`): each once, with its meaning and
default, the layout rules' defaults and `layout.md`'s list made from it.
