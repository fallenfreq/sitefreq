---
id: T-083
name: "Only marked elements get the theme's look"
epic: Theme and classes
type: feature
state: unstarted
priority:
created: 2026-12-05
completed:
related: [T-179, T-185, T-190]
---

**Only marked elements get the theme's look**, as `sf` means: outside the reset, rules need a
class. Exceptions, each with its reason: the page's text (`body`) and the focus ring (every
focusable thing needs it). One list in code of the HTML elements a theme may give a look to
through `sf`, the spec's and not the root theme's: every element with a meaning of its own (`nav`,
`table`, `hr`, a field), whatever a theme draws today, but not the generic boxes (`div`, `span`),
which may wear `sf` or other classes but needn't, and which a theme's rules may still name with a
class (`span.sf-loudness-3`; T-185);
shown beside `sf` on element-markers.md and made from it. Pages follow it: the editor writes `sf`
on every element of a page on the list. Today it misses two the root theme draws: a page's rule
(`hr`) gets the browser's line in the text colour, not `hr.sf`'s, and a table misses `table.sf`'s
smaller text. A validator suggestion where an element on the list lacks `sf`; none for `sf` on an
element off it, which does no harm (owner, 2026-12-16). `a.sf` becomes the theme's link look, which text links wear (the editor
writes it); a link drawn as a button wears a new marker, its name for the owner (a link can't sit
in a `<button>`: interactive elements don't nest), and the root theme gives it `button.sf`'s
whole look, the loud fill included (T-185). Today's link-buttons: the home page's call to
action, the nav bar, menu rows. Then element-markers.md's opening ("themes style them with element
selectors") and cascade-layers.md's `sf-element` row follow.

The list goes in the design system, as the spec's. The theme file schema (T-179) then reads it
plus `div` and `span` for the elements a rule may name, instead of the API's safety list, which
has no `div` (owner, 2026-12-16).
