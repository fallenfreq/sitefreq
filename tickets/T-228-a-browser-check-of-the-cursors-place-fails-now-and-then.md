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

The cause isn't known. Read once as it failed (WebKit, after the reload): the page was at its very top, the
cursor in the right line about 3,450px down, the pictures at their full height. So the editor's one scroll as
it opens (`rememberCursor.ts`) didn't take, or was undone. Nothing else of ours, nor the router's scroll
restoration, scrolls the editor's page then.

Ruled out:

- **The pictures having no size.** With a width and height on them the check still failed (2 of 6 in WebKit,
  then 1 of 30).
- **A plain reload.** 163 in one WebKit tab, one after another, all opened on the right line, so what the check
  does before it reloads matters, or how busy the computer is.

Seen on the way: a picture with no size that arrives between the editor's scroll and the next frame pushes the
line down in Playwright's WebKit, not in Chrome. The app does nothing about it: the editor warns about a picture
with no size (`require-picture-size`), and the author gives it one (owner).

The 2px and 1px failures are most likely the text font's: in most trial runs the editor's top bar was 96px as the
editor scrolled and 98px soon after, and 98px from the start in the one where the font was seen loaded already.

Next, if picked up: note the page's place at each frame through the check itself, which showed nothing when more
than that was recorded (it changed the timing).
