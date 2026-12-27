---
id: T-228
name: "A browser check of the cursor's place fails now and then"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-12-24
completed:
related: []
---

## What happens

"The editor opens a stored page where its cursor was left" (`client/e2e/app.spec.ts`) fails about one
run in five in WebKit, in both themes; Chrome passes. It fails in one of three places: after a
reload the cursor's line isn't just under the bar, it moves 2px once the pictures above it load, or
an arrow key moves the page 1px.

## What should happen

It passes every time. To find out first: whether the page really opens a little off in Safari, or
the check reads the line before it has settled.

## How to see it

From `client/`, `playwright test app.spec.ts --repeat-each 12 -g "where its cursor was left"` in both
WebKit projects: 4 of 24 failed on `main` (2026-12-24).

Maybe the same cause as the slash menu's case in `anchorFallback.spec.ts`, fixed 2026-12-27: it scrolled the
page as it focused the editor, which scrolls the cursor into view a frame later, so the page came to rest a
pixel apart from one load to the next.
