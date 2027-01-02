---
id: T-358
name: A code box shows its code is cut off
epic: Editor
type: bug
state: done
priority:
created: 2027-01-02
completed: 2027-01-02
related: [T-343, T-338, T-260, T-321, T-360, T-357]
---

**The problem:** since T-338 a code box showed its scrollbars and no fades (a box shows fades or
scrollbars, never both, as the mask would fade the scrollbars). A Mac shows scrollbars only while
scrolling, so nothing showed that code was cut off.

**Decided:**

- **A "Show scrollbars" switch** in the code box's "…" menus, off by default, so a code box fades.
  Like "Wrap long lines", one choice for every code box, kept in the browser.
- **The numbers are pinned in the code's scroll area**, a gap apart from the code, and the box
  keeps its size's room. The code box is left to right on a right-to-left page too (new).
- **A pinned part is told the gap beside it** (`--sfx-gap-beside`, spec; approved), along the way
  its layout spaces its items, so the theme can cover the gap while content passes under. The gap
  stays and nothing is added or taken away, so pinning moves nothing. A pinned layout is told its
  parent's gap or none, never its own. Root covers it in the surface colour inside the overflow
  states, with its shadow past the gap.
- **Validator suggestions** (names approved): `prefer-table-for-pinned-headings` (pinned headings
  of rows and columns are a table), `prefer-plain-box-around-pinned-layout`.

**What was learnt (don't redo):**

- **Taking padding away beside a pinned part failed three ways:** the pinned part's padding
  replaced the component's own, sized boxes gained padding, and a pinned part moved when pinned.
  The owner's rule: fixed CSS may take away, never add, to a box the theme draws.
- **Nobody outside a theme can know a box's padding:** the spec never says a size sets padding, and
  component CSS and layout can pad too. So the gap, which the fixed CSS does know, is what's told.
- **Copying the gap with margins** was rejected as more complication than it's worth.
- **Handing over the edge's padding** (`var(--sf-padding)`) was wrong for the same reason, and not
  needed: the spec already keeps a card and its scroll area on separate elements, the card with
  the padding, the scroll area with none.
- **Research:** nobody puts a gap beside sticky content. Tables and data grids use cells with their
  own padding (TanStack, Carbon, MUI); CodeMirror's gutter is an opaque sticky strip; Monaco puts
  its numbers in a separate clipped area; Carbon pins the whole heading row as one box. CSS gap
  decorations draw lines only, scroll with the content and ship only in Chrome 149.
- **Limits worked through with the owner:** a grid with a pinned heading column or row is a table
  (the headings don't join into one band); a pinned cell in a row of a grid (`sl-row`) is the same;
  a pinned layout with pinned items of its own goes in a plain pinned box; a part pinned left as
  the last item of a row widens the scroll area slightly while scrolled (a fix broke right to
  left); a corner pinned both ways and a boundary line beside the cover are T-360.
- **The fade's length following the room** was tried and taken out: T-357.
- **Accepted limit:** the cursor's clearance from the numbers is measured when the numbers or the
  code resize. A new gap alone (a theme change while the box is open, code too long for the box)
  moves the code without resizing it, so the clearance catches up at the next resize. ProseMirror
  takes the clearance as a fixed number, so reading it at each scroll would need its own scrolling.

**Live:** released in 0.10.4, on Somefreq 2027-01-02 with Root 2.135.12. The Theme states page's
grids as tables moved to T-360.
