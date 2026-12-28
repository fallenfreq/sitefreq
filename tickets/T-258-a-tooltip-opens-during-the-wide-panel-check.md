---
id: T-258
name: 'A tooltip opens during the wide panel check'
epic: Popovers and browsers
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-28
related: [T-074]
---

## What happens

"A wide panel on a short narrow screen: scrolling the page brings it into view, without anchor
positioning too" (`client/e2e/anchorFallback.spec.ts`) fails now and then in WebKit: two boxes are
open, the panel and a "Wrap In" tooltip, where it looks for one. The check scrolls the page with the
pointer still over the toolbar, a button moves under it, and after its delay the tooltip opens.

## What should happen

The check keeps hold of the panel it opened, not any open box, so a tooltip doesn't count.

Parked, not part of this: whether a tooltip should open at all when a button scrolls under a pointer
that hasn't moved (an idea for the owner, not decided).

## How to see it

From `client/`, `playwright test anchorFallback.spec.ts:251 --repeat-each 10 --retries 0`: 4 of 40
WebKit runs failed on `main` (2026-12-26, on battery); Chrome passed.

## Done (2026-12-28)

Each check in the file looks for the panel or the tooltip it opened, not any open box.
