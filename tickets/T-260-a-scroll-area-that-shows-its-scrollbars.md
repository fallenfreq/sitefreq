---
id: T-260
name: 'A scroll area that shows its scrollbars'
epic: Theme and classes
type: feature
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-239]
---

## Who it's for and the problem

Authors with content too big to find their way round without scrollbars, such as a large grid or
table. `sl-scroll-x` hides its scrollbar (a compact row has no room for one), and because
`scrollbar-width` is one setting for the whole box, a box wearing `sl-scroll-x` and `sl-scroll-y`
loses its up-and-down scrollbar too, although the root theme's notes say `sl-scroll-y` keeps the
browser's. With a mouse, such a box scrolls sideways only with Shift and the wheel. The Theme states
page's grids (T-239) are the first case.

## What it should do

A new layout class, `sl-scrollbars` (name agreed with the owner, 2026-12-26): a scroll area that
shows its scrollbars, whichever ways it scrolls. One class, not one per direction: browsers have no
standard way to show one direction's scrollbar and hide the other's. The default stays as it is
(the owner's choice): `sl-scroll-x` hides its scrollbar unless the box also wears `sl-scrollbars`.
On a box with only `sl-scroll-y` it changes nothing.

It goes in the vocabulary, the layout CSS (the same layer that hides the scrollbar, so it can undo
it, `::-webkit-scrollbar` included), the scroll areas page and the root theme's notes on scroll
areas. The Theme states grids then wear it.
