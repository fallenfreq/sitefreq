---
id: T-281
name: 'Icons show as cut-off names until their font arrives'
epic: Small clean-ups
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-280]
---

## What happens

On a first visit with a slow connection, icons are blank for up to about 3 s, then show the start of
their names ("ex", "for", "pe") until the icon font arrives: the editor's toolbar is a row of cut-off
words. The browser does this with any font set to `font-display: block`. At about 8 Mbps the font takes
about 5 s; on a slow phone (about 1.2 Mbps) about 30 s. A later visit has the font already.
T-280 made it show for longer: the page is now up long before the font.

## What should happen

An icon is never shown as part of its name. The font keeps every icon, and the weight and fill a
theme can set.

To find out: how others handle it, and whether a smaller font is enough. The font is 4.5 MB with four
settings an icon can vary by (fill, weight, grade, optical size). Measured 2026-12-27 with
fontTools: 2.6 MB with grade fixed at its default, which nothing in the repo sets (a theme can, by
`font-variation-settings`); 1.2 MB with optical size fixed at 24 too, which changes how larger
icons are drawn.

## How to see it

Slow the network in Chrome's tools, tick "Disable cache" and open `/editor`.
