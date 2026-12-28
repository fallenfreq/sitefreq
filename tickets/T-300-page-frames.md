---
id: T-300
name: 'Page frames: each page says which frame it sits in'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-279]
---

## What

The owner's idea (2026-12-27): admins make page frames, and the platform gives default ones (a nav,
a footer). Each page names its frame. Today a site has one frame, set in its code
(`navigation` and `footer` in its settings).

## Shape agreed so far

A frame is a component that takes the page in its slot, as content is already put into a
StackableSheet. T-279 stores a published page as its frame plus its part, cut at two comment marks
the frame draws around its slot, so frames made by admins need no new way of storing.

## Questions when picked up

- Where admins make a frame (the editor, with the nav and footer as blocks?), and what a frame may
  hold.
- What a page with no frame named gets.
- T-279's rule that a frame draws only from the site's code and design, never from database rows: a
  frame made by an admin is data, so its redraw follows its own changes.
