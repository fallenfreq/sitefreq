---
id: T-347
name: One scroll class or two
epic: Layout
type: idea
state: unstarted
priority:
created: 2026-12-31
completed:
related: [T-260, T-338]
---

**One scroll class or two?** `sl-scroll-x` and `sl-scroll-y` name a direction CSS doesn't keep: a
box that scrolls one way scrolls the other too once its content outgrows it, whichever class it
wears. What's left between them:

- Both drop the padding at a pinned edge, which is per side already, so one class could hold all
  four.
- Only `sl-scroll-x` hides its scrollbars (unless `sl-scrollbars`) and stops a swipe at its end,
  made for a compact row. CSS has one scrollbar setting for a box, so hiding them hides the
  up-and-down bar too.

Should SF have one scroll class, with hiding the scrollbars its own choice? It'd take names away,
so check every use and theme rule first.
