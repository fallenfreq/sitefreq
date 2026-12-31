---
id: T-333
name: 'The code box: full screen, line numbers and wrapping'
epic: Editor
type: feature
state: started
priority:
created: 2026-12-30
completed:
related: [T-003, T-315, T-318, T-321, T-322, T-338, T-340]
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

## Decided (owner, 2026-12-30)

- **Wrapping is one choice for every code box,** remembered in the browser, and off to begin with: it's down to how someone
  likes to read code, so it isn't set again in each box. The cost: a narrow box can't wrap while a wide one doesn't.
- **Lines are numbered in every box at every size,** the Style box in the panel too: wrapped in a narrow box, the number is
  what shows where a line begins. The cost there is about a tenth of its width.
- **Wrapping is in a ⋮ menu at the top right, and full screen is a button at the bottom right:** ⋮ is always last in its
  corner, and people look for full screen at the bottom. They share a narrow column beside the code, so they never cover
  it; a row above the code left an empty band there. The code view's wrapping is in the editor's own ⋮ menu.
- **Built from what's there:** the app's own components and composables wherever they fit, nothing written twice.

## How

- The field is a frame round something with parts of its own (`sf-content-frame`) now that it has buttons, and its code
  has the code block's own look, as the code view's does.
- For full screen the box itself moves into a dialog beside it, the one a question to the user opens in (`ModalScreen.vue`).
- A number is drawn by the style from its line's first character. As an item of its own in the code, Chrome's cursor
  stopped at it and went no further.

## Limits

- Not tried on a phone's own keyboard.
- With everything selected, Enter does nothing, as in the page's editor; Backspace or typing takes its place (owner,
  2026-12-31).
- A mistake first marked above what's in view can move the box by a line, as the browser keeps its place by a line that's
  drawn again. The next key brings the cursor's line back (owner, 2026-12-31).
