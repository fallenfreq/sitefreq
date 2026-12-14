---
id: T-173
name: Safari waits for the theme's stylesheet before the app starts
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-14
completed: 2026-12-14
related: [T-158]
---

Found by T-158's checks on the test site. On a first load, Safari could start the app before the
theme's stylesheet had arrived, so the page's first look had no theme colours (black text). When
the stylesheet landed, every element's colour fade played, so text faded from black to its
colour. Chrome waits for the stylesheet before starting the app, so it never showed there, and
Somefreq's dev server hid it: live reload's inline script made Safari wait. Live has no live
reload.

Fix: the theme's stylesheet link now comes before the build's inline dark mode script. A
browser holds an inline script until the stylesheets above it have loaded, so the app starts
after the theme is in. Measured on the test site without live reload: the stylesheet was in
before the app started on 3 of 3 loads, and the first frame had the theme's colours.

A check guards it: on a first load with the stylesheet slowed, the page shows first in its theme.
