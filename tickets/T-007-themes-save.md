---
id: T-007
name: "A theme's save"
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-11-02
completed:
related: [T-179, T-185, T-190]
---

**A theme's save** (later, once there's a theme editor) checks its rules with the rules that
read CSS, and refuses a selector outside the closed set (`valid-selector-shape`). A candidate:
a fill's background or a tint's border set directly instead of through its part, as a
context would then change that fill (parts.md, "Fill parts").

The app writes a theme as its file, in the form T-179 fixes for its export, and the platform's
theme files are refreshed from it: once the editor edits the database, the files are what it
exports, never a second source, or a reseed loses its edits (owner, 2026-12-16).
