---
id: T-193
name: 'Turning a rule off in the editor'
epic: 'Ideas, not decided'
type: feature
state: unstarted
priority:
created: 2026-12-17
completed:
related: [T-005, T-006, T-083, T-194]
---

**Who it's for and the problem.** Some rules flag what an author may do on purpose. The first known
case: `prefer-theme-look` (T-006) would flag every plain list built into a layout, if the editor
gets plain elements (T-194). Today it has none: every block wears `sf`, so the editor doesn't run
that rule, and nothing needs turning off yet (2026-12-17). In code, ESLint's config turns a rule off
and a comment turns it off for one line (T-006). The editor has no way to turn any rule off.

**What it should do.** A site setting turns a rule off for the whole site; each rule is on by
default (owner, 2026-12-17). Not one element at a time: that needs a marker on the page only the
editor reads, which a paste never carries (page-format.md).
