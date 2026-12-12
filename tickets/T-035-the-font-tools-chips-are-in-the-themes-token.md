---
id: T-035
name: "The Font tool's chips are in the theme's token order"
epic: Editor
type: bug
state: unstarted
priority:
created: 2026-11-20
completed:
related: []
---

**The Font tool's chips are in the theme's token order**, not the slots' (`buildPalette`,
`fontPalette.ts`): with the test theme, sizes run 2xl … 9xl, base, lg, sm, xl, xs, and line
heights loose … tight. The slot lists in `shared/textLooks.ts` run smallest first.
