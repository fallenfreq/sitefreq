---
id: T-300
name: 'Page frames: each page says which frame it sits in'
epic: Bigger work
type: feature
state: started
priority:
created: 2026-12-28
completed:
related: [T-279, T-306, T-315, T-316]
---

## What

The owner's idea (2026-12-27): admins make page frames, and the platform gives default ones (a nav,
a footer). Each page names its frame. Today a site has one frame, set in its code
(`navigation` and `footer` in its settings).

## Shape agreed so far

A frame is a component that takes the page in its slot, as content is already put into a
StackableSheet. T-279 stores a published page as its frame plus its part, cut at two comment marks
the frame draws around its slot, so frames made by admins need no new way of storing.

## Decided (owner, 2026-12-29 and 30)

- **A frame is a page** holding a `frame-page` block, which marks where each page goes, in any block (such as
  a column beside a sidebar). The server marks a page as a frame from its content at each save. Adding the block
  makes a page a frame, taking it out makes it a page again; no other behaviour of its own.
- **Save refuses** a second one, and taking it out of a frame that pages use, or the default, naming them.
- **Admin > Page frames** lists them: New page frame (which opens on a nav, the block and a footer), the pages
  using each, and Use as default. A page chooses its frame in the editor's "⋮"; one that chooses none has the
  default, which is Sitefreq's own header and footer until a frame is chosen as it.
- **Nav and footer are ordinary blocks** (`site-nav`, `site-footer`); the nav shows Main menu from the Data
  page. A site's own nav is a block too, and the settings `navigation`, `brand` and `footer` go away.
- **Admin pages always have Sitefreq's own frame,** so a mistake in one can't leave an admin with no way back.
- **Saving a frame draws again only the pages using it.**
- **An empty component block shows a button in the editor** that adds a paragraph to type in. A plain box
  doesn't: it can be empty on purpose, such as a badge's dot or a layer over a picture.
- **The empty paragraph at the end is only the editor's,** there to type in: no page saves it. Today pages do, as
  an empty line under what ends them.
- **A frame can't have a frame of its own,** and is at most 100,000 bytes, as it's sent with every page in
  it (measured: about 10 ms of Cloudflare's CPU a megabyte, T-306).
