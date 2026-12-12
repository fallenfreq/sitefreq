---
id: T-126
name: 'A box says what it has; later rules read it'
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-11-23
completed:
related: []
---

**A box says what it has; later rules read it** (a pattern for theme authors and the theme
editor). The line parts and the fill part (`docs/design-system/themes/root-theme/parts.md`, "Fill
parts") are this already. Rules that undo a later layer and put it back could follow it:
`sf-is-contained × sf-boundary-right` (the separator contained clears), hover and pressed ×
variant (a theme's fill gives way to the root's colours on hover; words are text parts),
the three-side panels' corners (already read `--sfx-depth-radius`), and a contained field typed
in, which restates the field's surface and edge (one place to change, both
follow). Today they share tokens only, so a theme that rewrites the `sf-field` rule leaves the
typed-in look behind.
