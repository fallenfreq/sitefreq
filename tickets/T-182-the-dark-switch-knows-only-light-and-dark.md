---
id: T-182
name: 'The dark switch knows only light and dark'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-177, T-179, T-180, T-190, T-192, T-232]
---

## Who it's for and the problem

The platform's dark mode store names three themes (light, dark, pink) and holds Somefreq's hidden
pink switch; the platform's build adds `theme-dark` before the app loads when the device asks for
dark. Pink is Somefreq's (T-179).

## What it should do

- The platform's switch knows light and dark only (the `theme-dark` class); the pink switch
  moves to Somefreq, which installs Pink with the import (T-180).
- What the switch does when Dark isn't on (T-177) is decided and built in T-232.
- **A site chooses the two themes it switches between** (owner, 2026-12-24), so one with a light and a dark
  theme of its own (T-192's lilac) uses them. A setting of the site's, not of the switch, as the page's first
  script needs it before there's a switch.
- Until T-192, the pink key shows Root's look: Pink's data went in T-190.
