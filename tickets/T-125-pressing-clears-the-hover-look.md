---
id: T-125
name: 'Pressing clears the hover look'
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-12-03
completed:
related: []
---

**Pressing clears the hover look.** With a mouse, pressing would show the
box as at rest, so a click shows as a change, and dark's red and blue pressed on a menu or modal
(4.07, 3.82:1) would pass. Simple with a mouse: hover's pseudo-class becomes "over and not
pressed", and the pressed rules go. Touch has no hover, so a tap would show nothing: it needs
the tint while pressed instead, and hover looks only where hover exists (which also ends the
tint that stays after a tap). The stylesheet builder writes each rule for every device today.
Rejected: a pressed tint in the page's colour (gone on the page, faint grey or darker elsewhere).
