---
id: T-074
name: 'A panel that fits nowhere, in WebKit'
epic: Popovers and browsers
type: bug
state: unstarted
priority:
created: 2026-10-18
completed:
related: []
---

**A panel that fits nowhere, in WebKit.** Where a panel fits nowhere (a short screen, its
button mid-screen), WebKit lets it run off the top of the screen where Chrome slides it down,
as the spec says. It's WebKit's, with or without a fixed bar. `align-self: safe start` stops it
at the top in WebKit, but then Chrome no longer slides a panel up on a page that doesn't
scroll, so it's out. In the editor the room past the end brings the panel into view; elsewhere,
at the very end of a page on a short screen, its top could stay cut off (not tried). Marked
expected to fail in WebKit (`anchorFallback.spec.ts`).
