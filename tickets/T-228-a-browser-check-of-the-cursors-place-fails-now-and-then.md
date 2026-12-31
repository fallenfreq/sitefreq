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

## Found (2026-12-31)

**The line isn't under the bar, the page at its very top: the app, in Safari's engine.** WebKit starts the app
before the stylesheets linked after the page's last inline script have arrived (Google's fonts, the app's own);
Chrome waits for them. The editor then scrolls to its cursor while the page can't be drawn yet, laid out without
those styles, and WebKit drops the scroll as they arrive: the page is at 0 at its `load` event. A person using
Safari on a slow connection opens the page at its top. `client/src/start.ts` takes the stylesheet to have loaded
before the app starts.

To see it every time: in the check, before the reload, hold `https://fonts.googleapis.com/**` for 900 ms (or the
app's own stylesheet, `/assets/index-*.css`). WebKit fails 2 of 2 and Chrome passes 2 of 2; the same on a plain
visit. Holding the platform's stylesheet, the font files or the `load` event changes nothing.

Left: the app is shown, in Safari's engine too, only once the page's stylesheets have arrived, with a stylesheet
that never loads not keeping the page from showing.

**The line moves 2px: the check.** The bar is 2px taller in its own font, which could arrive after the check had
measured (fonts held 600 ms: 6 of 6 failed in WebKit). It waits for the font now: 0 of 24.

**An arrow key moves the page 1px:** not seen again.

Ruled out: the pictures having no size, and a plain reload.

A picture with no size that arrives between the editor's scroll and the next frame pushes the line down in
Playwright's WebKit, not in Chrome. The app does nothing about it: the editor warns about a picture with no size
(`require-picture-size`), and the author gives it one (owner).
