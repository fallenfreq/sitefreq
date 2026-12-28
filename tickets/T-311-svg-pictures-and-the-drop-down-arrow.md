---
id: T-311
name: "SVG pictures, and a drop-down list's arrow"
epic: Editor
type: bug
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
related: [T-302]
---

Found on somefreq.com after T-302's release.

- **An SVG was refused** with "isn't a picture this browser can open", which it is: the shrinking step can't
  open one, as only an `<img>` can. SVGs are now taken, and sent as they are.
- **A drop-down list's arrow pointed up** in Root, since it was first drawn: its two halves were the wrong
  way round.

## Decided (owner, 2026-12-28)

- **SVGs aren't sanitised.** That means finding every dangerous thing in a file, and can break good
  drawings. The address's policy stops any of it running instead. Tried in Chrome and WebKit with an SVG
  holding scripts, handlers, a `javascript:` link and outside files: in a page nothing ran, with or without the
  policy; opened by itself all of it ran without, and nothing with.

## Accepted limits

- Opened by itself, an SVG's links still work, so one could be drawn to look like a page of the site's. Only
  an admin can add one.
- An SVG saved as UTF-16, which hardly any program writes, is refused: it can be saved as UTF-8.
- One that states no size goes in small, as browsers have it (a `viewBox` of 1000 by 500 as 300 by 150),
  in its own proportions.
