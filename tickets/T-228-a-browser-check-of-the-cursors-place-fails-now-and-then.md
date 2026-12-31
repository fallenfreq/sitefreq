---
id: T-228
name: "A browser check of the cursor's place fails now and then"
epic: Editor
type: bug
state: done
priority:
created: 2026-12-24
completed: 2026-12-31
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

## Found and fixed (2026-12-31)

**The line wasn't under the bar, the page at its very top: the app, in Safari's engine.** WebKit started the app before the
stylesheets linked after the page's last inline script had arrived (Google's fonts, the app's own). By the HTML standard a
module script waits for them, as in Chrome. The editor scrolled to its cursor while the page couldn't be drawn yet, laid out
without those styles, and WebKit dropped the scroll as they arrived: on a slow connection the editor opened at the page's top.

A script written at the end of the page's body now waits for every stylesheet above it, and the app for the script
(`client/build/sitefreq.ts`). It costs Safari little: nothing is drawn before the stylesheets are in, in either browser, so a
page drawn ahead of time shows as soon as before. The app itself now starts after them, as in Chrome: its first paint was 2.11 s
against 2.03 s with the fonts 2 s late, and what a page asks the server for is asked for that much later.

The check holds Google's fonts 900 ms before its reload: without the fix WebKit failed 4 of 4, with it 0 of 8, Chrome 0 of 12.

**The line moved 2px: the check.** The bar is 2px taller in its own font, which could arrive after the check had measured. It
waits for the font now.

**An arrow key moved the page 1px:** not seen again.

Ruled out: the pictures having no size, and a plain reload. A picture with no size that arrives between the editor's scroll and
the next frame pushes the line down in Playwright's WebKit, not in Chrome. The app does nothing about it: the editor warns
about a picture with no size (`require-picture-size`), and the author gives it one (owner).
