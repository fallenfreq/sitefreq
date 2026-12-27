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

## Found (2026-12-27)

The first failure (the line isn't under the bar) is the app's, not the check's. The editor scrolls to the
cursor's line once, as it opens (`rememberCursor.ts`), and leaves the browser to keep the line there as
pictures above it arrive. WebKit doesn't when one arrives after that scroll and before the next frame: a
600px picture given its height at that moment pushed the line from 101px to 701px down the window, and it
stayed there. Given it in the same task as the scroll, or three frames later, WebKit kept the line in place;
Chrome kept it at every moment tried. In the check the pictures arrive whenever they do, so it fails when one
lands in that gap. Tried in Playwright's WebKit, not real Safari. Repeating the check can't show more.

The 2px and 1px failures are most likely the text font's: in most of these runs the editor's top bar was 96px
as the editor scrolled and 98px soon after, and 98px from the start in the one where the font was seen loaded
already. The place under the bar is worked out from its height.

To do: put the line back under the bar if it has moved by the time the first frame is drawn, unless the
person has scrolled, clicked or typed; and have the check wait for the text font before it measures, with a
case of its own for a picture arriving in that gap.
