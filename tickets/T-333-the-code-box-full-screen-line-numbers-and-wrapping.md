---
id: T-333
name: 'The code box: full screen, line numbers and wrapping'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-30
completed:
related: [T-003, T-315, T-318, T-321, T-322]
---

## Who it's for and the problem

Whoever writes code in the app: JSON on the Data page, or for a block's list in the Attributes panel (T-003), CSS in the
Style box, and a page's HTML in the code view. All are one code box (T-318), but only the Style box opens in full
screen, and none has line numbers or wraps a long line.

Its look is wrong in places too (seen in Chrome under the Root theme, 2026-12-30):

- **The Style box in the Attributes panel** has next to no space above its code (0.25 px, with 7 px at the sides).
- **Its full screen** is as wide as the window, where its CSS asks for 800 px at most. The button that shrinks it sits
  across the code box's top right corner, half in the box and half out.
- **The code view** is a page's whole code in a box with 12 px above and 16 px beside it, little for its size.

## What it should do

- **Every code box that's a field opens in full screen and shrinks back,** by the same button in the same place: on the
  Data page, for a block's list, and in the Style box. That's part of the code box itself, so each place gets it with
  nothing of its own. The code view fills the page already.
- **Lines are numbered,** in every code box.
- **Long lines can be wrapped or left to scroll,** as whoever is writing chooses.
- **The space inside suits the box's size:** the Style box has some above and below its code, and the code view has more,
  by a bigger size class rather than padding of its own (owner, 2026-12-30).

## Now

The box is `CodeBox.vue`, and `CodeField.vue` for one that's a field, which grows to half the screen, then scrolls (T-003). The
full screen is all in `StyleAttrEditor.vue`: a dialog left in place, so it opens over the panel without closing it.

## Questions when picked up

- Whether wrapping is remembered, for all the boxes or each, and what it starts as.
- Whether the Style box needs numbers in the panel, where it's 258 px wide, or only in full screen.
- A line number is never copied or saved with the code, nor read out before each line by a screen reader, and stays beside its
  line when that wraps. The box is ProseMirror's, with no line numbers of its own (T-318 says why not a code editor
  library).
