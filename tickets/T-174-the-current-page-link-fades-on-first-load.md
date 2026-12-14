---
id: T-174
name: The nav's link to the current page fades into its look on a first load
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-14
completed:
related: [T-173]
---

Seen while writing T-173's check, on the test site's /about: just after the app first shows, the
nav's About link takes its current-page look and its colours fade in, where the rest of the page
is already in its theme. Its colour fade also restarts every frame for a while (a
`transitionrun` for `color` about every 16 ms), so it may finish later than the fades around
it. Not yet measured: whether this is the owner's "text fades at different times", and whether
a child whose colour comes from a fading parent restarts its own fade the same way (the global
transition on `*`).
