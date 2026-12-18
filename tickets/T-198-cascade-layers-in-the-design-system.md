---
id: T-198
name: "The cascade layers' order and kinds in the design system's data"
epic: 'Theme and classes'
type: chore
state: unstarted
priority:
created: 2026-12-18
completed:
related: [T-164, T-190]
---

The spec's cascade layers are spec: their order, which kind of class goes in which layer, that a
rule goes in its highest class's layer, and that a rule naming only `sl-` classes goes in
`sf-element` (docs/design-system/components/cascade-layers.md). Any platform using the spec must
place a theme's rules the same way, or themes would beat each other differently on each.

Today that data is written only in Sitefreq's code. The kind-to-layer list (`KIND_TO_LAYER`) and
the kinds' order (`KIND_SORT_ORDER`) are in `api/src/domain/types.ts`, and the layer order (the
`@layer` line) is in `api/src/domain/generateCss.ts`. The rest of the spec's data (classes,
tokens, the elements and pseudo-elements a rule may name) is in the design system's package,
which the docs' lists are made from and checked against.

Move the layer order and the kind-to-layer list into the design system's package (next to the
class kinds in `design-system/vocabulary.ts`). Sitefreq's generator then reads them from there,
and the cascade-layers page's `@layer` line and its table are checked against them, as the other
lists are (`pnpm docs:lists`). Nothing a page shows changes.
