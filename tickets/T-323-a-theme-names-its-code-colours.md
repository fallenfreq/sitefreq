---
id: T-323
name: 'A theme names its code colours'
epic: Themes
type: feature
state: done
priority:
created: 2026-12-29
completed: 2026-12-29
related: [T-304, T-318, T-322]
---

## Who it's for and the problem

Theme authors. Code's colours and background were highlight.js's Rosé Pine, one file for light and one
for dark, picked in the app. No theme could change them: the file was outside the cascade layers, so it
beat every theme.

## What it does

- A theme names a scheme with `codeColors` (owner, 2026-12-29), a setting of Sitefreq's and not the
  spec's yet, built into the stylesheet with the theme (docs/themes.md, "Code's colours"). Root names
  `ros-pine-dawn` and Dark `ros-pine-moon`, as before.

## Left for later

- Whether each scheme reads well enough on its background isn't checked (contrast).
- A theme could give the 13 colours itself, in place of a scheme's name.
