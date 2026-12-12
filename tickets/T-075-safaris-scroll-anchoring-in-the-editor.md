---
id: T-075
name: "Safari's scroll anchoring in the editor"
epic: Popovers and browsers
type: bug
state: unstarted
priority:
created: 2026-11-21
completed:
related: []
---

**Safari's scroll anchoring in the editor.** Safari 27's anchoring keeps the line being written
still as late pictures above it load only with a size container somewhere not around the
editor (any box: the page's end, the top bar, an empty box; one around it, such as `main` or
`html`, doesn't do). The editor hides the site's nav, which is one, so the page's end is one
instead (`App.vue`, a workaround; `app.spec.ts`, "the editor opens a stored page where its
cursor was left", fails without it). Measured in Playwright's WebKit, not real Safari 27. To
report to WebKit: the app with no container beside the app with an empty one beside the page
(a bare page didn't show it), and the workaround removed once fixed. Safari
before 27 has no anchoring: there such a picture pushes the line down. Pictures with a known
size wouldn't push it in any browser.
