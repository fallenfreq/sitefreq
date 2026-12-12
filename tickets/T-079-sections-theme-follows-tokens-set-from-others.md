---
id: T-079
name: "A section's theme follows tokens set from others"
epic: Theme and classes
type: bug
state: unstarted
priority:
created: 2026-12-10
completed:
related: []
---

**A section's theme follows tokens set from others**: a theme on a section that changes a
token the root theme sets another from (`--sf-primary` from `--sf-primary-4`) leaves that other
as the root theme worked it out for the page, so the theme sets it too
(docs/design-system/themes/README.md, "Turning a theme on"). The generator could write the
root theme's line again on the theme's class wherever the theme changes a token in its value,
so a section's theme works as the whole site's does; then that paragraph goes.
