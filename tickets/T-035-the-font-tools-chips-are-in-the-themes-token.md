---
id: T-035
name: "The Font tool's chips are in the theme's token order"
epic: Editor
type: bug
state: done
priority:
created: 2026-11-20
completed: 2026-12-29
related: [T-209]
---

Done by T-209: every tool takes its choices in the range's own order, checked by "the tools offer
the steps in their order" (`client/e2e/blockSettings.spec.ts`).

**The Font tool's chips are in the theme's token order**, not the slots' (`buildPalette`,
`fontPalette.ts`): with the test theme, sizes run 2xl … 9xl, base, lg, sm, xl, xs, and line
heights loose … tight. The slot lists in `shared/textLooks.ts` run smallest first.
