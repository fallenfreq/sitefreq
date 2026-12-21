---
id: T-209
name: The editor's size choices are in alphabetical order, not the scale's
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-21
completed: 2026-12-21
related: [T-201, T-206]
---

## What happens

The editor's choices for a token range follow the order of the token list stored with the
stylesheet, which is sorted by name. So spacing (the Attributes panel's gap and padding rows) runs
2xs, lg, md, none, sm, xl, xs, and the Font tool's sizes run 2xl … 9xl, base, lg, sm, xl, xs, its
line heights loose, none, normal, relaxed, snug, tight, and its letter spacing normal, tight, wide
(seen in Chrome, 2026-12-21). Ranges whose names sort in order (corners 0 … full, alpha 1 … 9)
look right by chance.

Found during T-206, which kept the order as it was: every tool now takes its choices from one place,
the token store's `choices`, so the fix is there.

## What should happen

Each range's choices in its own order, as the spec lists its steps (`TOKEN_RANGES` in the design
system): none, 2xs, xs, sm, md, lg, xl; xs, sm, base, lg, xl, 2xl … 9xl; none, tight, snug,
normal, relaxed, loose; tight, normal, wide.

## How to see it

Open `/editor?seed=tests`, select a Card, open the Attributes panel and add padding: the list is in
alphabetical order. Or open the Font tool on any text: the sizes are. The stored order is
`api/src/domain/stylesheetBuilder.ts`, where the main theme's tokens are sorted by name.

## Done

The token store's `choices` walks the design system's list of every token (`TOKENS_IN_FULL`): each
range's steps in order, then the semantic tokens; the stored order stays the stylesheet's. Shadow
now runs none, sm, md, lg, xl, and the colour families follow the spec's grouping (scales, text and
page colours, the fills, their inks, the text on them), with the colour tool's own shade sort gone
(owner, 2026-12-21). Checked by `client/e2e/blockSettings.spec.ts`, "the tools offer the steps in
their order".
