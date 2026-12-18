---
id: T-182
name: 'The dark switch knows only light and dark'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-177, T-179, T-180, T-190, T-192]
---

## Who it's for and the problem

The platform's dark mode store names three themes (light, dark, pink) and holds Somefreq's hidden
pink switch; the platform's build adds `theme-dark` before the app loads when the device asks for
dark. Pink is Somefreq's (T-179).

## What it should do

- The platform's switch knows light and dark only (the `theme-dark` class); the pink switch
  moves to Somefreq, which installs Pink with the import (T-180).
- Decide what the switch does when Dark isn't on (T-177): nothing visible, or hidden.
- Until T-192, the pink key shows Root's look: Pink's data went in T-190.
