---
id: T-280
name: 'The icon font holds up a first page'
epic: Small clean-ups
type: bug
state: done
priority: low
created: 2026-12-27
completed: 2026-12-27
related: [T-237, T-281]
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

## Done (2026-12-27)

The page no longer asks for the font first (its preload is gone); the browser asks for it when the
first icon is drawn. The preload, from 2024, was there to show icons sooner, but the page waited
behind the font. Measured on live's files in Chrome over a slowed HTTP/2 connection, a first visit's
time until the page's content shows:

| Page   | About 8 Mbps  | About 1.2 Mbps, 150 ms round trip |
| ------ | ------------- | --------------------------------- |
| Home   | 1.9 s → 1.5 s | 16.8 s → 5.4 s                    |
| Docs   | 3.0 s → 1.2 s | 23.1 s → 7.5 s                    |
| Editor | 3.4 s → 1.6 s | 32.2 s → 5.7 s                    |

The icons arrive at about the same time as before (31 to 34 s on the slower). Keeping the preload at
low priority was tried: the editor still took 27.6 s there. **Accepted costs:** on a later visit
the font is kept, but the browser asks whether it has changed, so icons show 0.1 to 0.5 s after the
page, where most came almost with it (the editor's 0.3 s after). And a first visit's page is up long
before its icons, so on a slow connection it shows them as cut-off names meanwhile (T-281): in the
editor for about 2 s at 8 Mbps and 25 s on the slower, where before the page itself came that late.
