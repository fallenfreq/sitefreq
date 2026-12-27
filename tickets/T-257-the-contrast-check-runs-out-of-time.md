---
id: T-257
name: 'The contrast check runs out of time'
epic: Theme and classes
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-27
related: []
---

## What happens

"Lines, focus edges and text can be seen on every surface" (`client/e2e/root-theme/contrast.spec.ts`)
measures every case on every surface, one after another, in one check per mode. Alone it takes about
22 seconds; in the full run it took 27 in WebKit and passed Playwright's 30-second limit in Chrome,
failing light and dark (2026-12-26, on battery). Each case added brings it closer.

## What should happen

Each surface (the page, a bar, a menu, a modal) is its own check: eight in place of two, each about
a quarter of the time, run side by side. The same cases and limits; a failure still names its case
and surface. Not a longer time limit, which only hides the growth.

## How to see it

From `client/`, `pnpm test:ui`, with the machine busy: the check's time in each project is near or
over 30s.

## Done (2026-12-27)

Each surface is its own check, eight in place of two. Each takes about 6 seconds, and no more than 6.6 with
every core of the Mac busy; the time is nearly all waiting for the pointer and the fades. All 1,112
measurements in Chrome and WebKit are the same as before.
