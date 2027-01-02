---
id: T-357
name: How far a scroll area fades
epic: Themes
type: idea
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-343, T-260, T-338]
---

**How far should a scroll area's edges fade?** Root fades a scroll area's edges over a fixed 60px
(its mask, made from the edge-fades parts). Two faults:

- **60px isn't a theme value.** Every other amount comes from a token.
- **It's the same everywhere,** so a small box fades over much of itself: a toolbar or path row,
  a text field, a menu.

**Where 60px came from:** a toolbar tweak before SF existed (40px to 60px, with the arrows moved
inwards), with no reason recorded. Later, fades were agreed to stay as they are while the
fade-or-scrollbars rule was settled, and that rule stands: a box shows fades or scrollbars, never
both, as the mask would fade the scrollbars.

**What was tried (T-343's follow-up, parked as `~/cfp-stack-parked/fade-follows-room.patch`):**
Root part `room-around`, passed down, set to the room step by every rule that gives room (each size,
depths 1 to 3, `pre.sf`, `td.sf`, `th.sf`, `sf-cell`, `sf-field`), default the page's spacing. The
mask faded over `max(2 × room-around, the md step)`.

| Where                            | Before | With it                  |
| -------------------------------- | ------ | ------------------------ |
| Toolbar and path row (2xs)       | 60px   | 8px, 16px with the floor |
| Menus in popovers, text fields   | 60px   | 16px                     |
| Areas inside raised boxes        | 60px   | 32px                     |
| Code box: code view, full screen | 60px   | 80px, 48px               |
| Page-level areas                 | 60px   | 48px                     |

**What the reviews found:**

- **It's a second copy of each box's room**, set beside its padding by every rule that pads: a
  parallel table to keep in step.
- **The room can't be known outside the theme.** The spec never says a size sets padding, and
  component CSS and layout can pad too. Only Root knows its own values, so this can only ever be
  Root's, never a rule another theme follows.
- **"The nearest box that pads" is really "the nearest box with a size":** a toolbar's own scroll
  area wears a size, so it's its own nearest.
- **A fade needs a floor.** Under about the md step it can't be seen (4px or 8px shows nothing),
  and high contrast keeps masks, so a fade too short there gives no sign of more either.

**Research:** no design system ties fade length to padding. Chrome's guidance is that
`scroll-padding` should match the fade, so the cursor and focused items aren't left under it (the
code box's right edge: CodeMirror keeps a scroll margin for the same reason). Corners once followed
size and that was reversed, and page builders' range-token classes (`sf-padding-*`, `sf-radius-*`)
are to go, so an author's choice is no argument either way.

**Open:** a token for the fade (one value, or a step per size), the floor, and whether scroll
padding should match it.
