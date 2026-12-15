---
id: T-186
name: 'Page authors style through themes, not look overrides'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-185]
---

## Who it's for and the problem

Page authors set looks with the toolbar's classes, such as a shadow (`sf-shadow-*`). These are
overrides fixed to a value: when the theme changes, they can no longer look right. An override
can also clash with what the theme draws: a shadow class replaces the theme's whole `box-shadow`,
the focus ring round an error's line included (an accepted limit, root theme's parts.md,
"Keyboard focus").

## What it should do

The owner (2026-12-15, during T-185): the page editor changes so people style by making themes
and sub-themes, not by overrides such as shadow values. The theme data (T-185) doesn't change to
suit toolbar classes; the editor changes instead. Only the toolbar writes `sf-shadow-*` today
(ToolbarShadowControl.vue); no component does.

Design to settle with the owner when it starts: which toolbar look tools go, what a sub-theme is
and how a page author makes one.
