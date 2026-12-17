---
id: T-196
name: 'Stacked shadows in the size tokens'
epic: 'Ideas, not decided'
type: feature
state: unstarted
priority:
created: 2026-12-17
completed:
related: [T-180, T-190]
---

**Who it's for and the problem.** A theme author may want a shadow size made of several shadows,
as Tailwind's sizes are. The size classes (`sf-shadow-md`) draw one shadow from the token's parts
(offsets, blur, colour), so the shadow colour class can recolour it; a stacked token has no single
parts, so T-180 refuses one. A theme's own rules can stack shadows in `box-shadow` meanwhile.

**What it should do, if wanted.** As Tailwind does: each layer's parts named (`--sf-shadow-md-2-color`
and so on), the size class drawing every layer, and the shadow colour class recolouring them all.
Root and Dark don't need it (owner, 2026-12-17).
