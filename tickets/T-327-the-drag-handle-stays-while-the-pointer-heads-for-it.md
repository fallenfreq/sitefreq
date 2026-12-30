---
id: T-327
name: The drag handle stays while the pointer heads for it
epic: Editor
type: feature
state: done
priority:
created: 2026-12-29
completed: 2026-12-30
related: [T-016]
---

## Who it's for and the problem

Content authors, in the editor. A block's drag handle sits outside the block, so reaching it means
leaving the block, which starts hiding it. It waits a second before fading so it can be reached, but
the wait makes it feel clunky: it lingers when you've moved on, and its timing isn't tied to what the
pointer is doing.

## What it should do

The handle stays while the pointer is moving towards it, and goes as soon as it moves elsewhere,
with no fixed wait. This is the "menu aim" pattern (a safe triangle between the pointer and the
target, as in mega menus and nested menus): look up how others do it and prefer a known way or
library before writing our own. Its fade-out once it goes, and its fade-in when it appears or comes back, are the theme's (T-016).

With a block selected, the handle doesn't go once the pointer has moved on: it moves to the toolbar,
at once since T-016 (it used to fade out first). How it should move there is decided here.

## Design (agreed 2026-12-30)

Today two fixed waits make the handle reachable: it follows the pointer only every 0.3 s, so a
block crossed on the way doesn't take it, and stays 2 s once the pointer has left its block, then
jumps to the toolbar. Both are menu aim done with timers, and both go.

- **Safe triangle, Floating UI's rules.** As the pointer leaves the hovered block, a triangle runs
  from where it left to the handle's far edge. While the pointer stays in it and keeps moving, the
  handle stays and blocks crossed don't take it. Out of it, slower than about 100 px/s, or still for
  40 ms short of the handle: it goes at once. Floating UI's `safePolygon` is plain DOM code but
  ships only in its React package, so its rules and numbers are copied (MIT, credited) into a small
  module of our own, not tuned. One change (owner, 2026-12-30): the triangle starts from the last
  point inside the block, not the first outside it. Floating UI's menus are left beside the
  submenu; our handle sits at a wide block's left end, and from their point the handle went on the
  first move from more than about 150 px away. Checked on a phone too, where the toolbar's slot is
  pushed left of the block.
- **What the author sees.** Hovering a block, its handle comes with no wait but the theme's fade. On the handle, it stays;
  leaving it follows the same rule. Once it goes, it is where it now belongs: over the block under
  the pointer, or in the toolbar's slot.
- **One rule wherever the handle is** (owner, 2026-12-30). The handle sits just above its block's
  top-left corner whether it's a hovered block's or in the selected block's toolbar, so heading for
  it from its block is the same move: the triangle runs to the handle for both.
- **Moving is going and coming, one handle** (owner, 2026-12-30). When its block changes, the handle
  wears `sf-is-leaving` where it is, so the theme fades it out; once that has finished (asked of the
  browser, no fixed time) it moves and wears `sf-is-entering`, so the theme fades it in. One element:
  no copy on its way out. With no motion it jumps. Not a slide: its position is worked out again on
  every scroll, so a slide would trail its block, and would sweep across the text.
- Heading for it or pressing it while it fades out brings it back: it stays its block's.
- **No triangle while it is on its way** (owner, 2026-12-30, for less code). While the handle still
  fades out from another block, there is nothing to head for: a quick move up out of the new block
  within that fade gives it to the block above. Once it has moved, fading in or not, the triangle
  runs to it.

Accepted limits: a slow move from far right on a wide desktop block loses it; a block inside the
hovered one takes it when crossed; with focus elsewhere it stays as it was until focus returns.

Fixed after it went live (owner, 2026-12-30), older than this ticket: after a drop the handle stayed
over whichever block took the dragged one's place until the pointer moved. Now it goes with the
block dropped, into its toolbar.

## Live

Live on Somefreq as Sitefreq 0.7.2 (2026-12-30).
