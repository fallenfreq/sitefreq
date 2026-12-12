---
id: T-096
name: "A button in a page holding only an icon isn't checked for `sf-icon`"
epic: Theme and classes
type: feature
state: unstarted
priority:
created: 2026-11-30
completed:
related: []
---

**A button in a page holding only an icon isn't checked for `sf-icon`.** The app's components
put it on (`SfIconButton`, `ToolbarButton`'s `icon`, the nav); an author's button without it
is wider than tall. CSS can't see text, the validator can: a warning could say so.
