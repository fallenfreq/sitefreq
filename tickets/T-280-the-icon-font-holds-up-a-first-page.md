---
id: T-280
name: 'The icon font holds up a first page'
epic: Small clean-ups
type: bug
state: unstarted
priority: low
created: 2026-12-27
completed:
related: [T-237]
---

## What happens

The icon font is 4.5 MB. The page asks for it first, beside the app's code, so on a slow
connection the two share it. On a slow phone (Chrome: 150 ms round trip, 1.6 Mbps, CPU 4x
slower, nothing cached; 2026-12-27) the app's code arrives at 3.1 s, 1.8 s without the font, and
the editor shows at 7.2 s, 4.3 s without it. Icons are invisible for 3 s, then shown as their
names ("dark_mode") until the font arrives, about 23 s.

## What should happen

The font doesn't hold up a page's own code. It keeps every icon and every style: an author can
pick any icon in the editor, and a theme can set an icon's weight and fill. To find out: what
asking for it first is for (it came with self-hosting the font, 2024, with no reason given), and
what a page shows while the font is still arriving.
