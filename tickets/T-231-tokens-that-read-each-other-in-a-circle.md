---
id: T-231
name: 'Tokens that read each other in a circle'
epic: 'Split: safe setup and themes'
type: bug
state: unstarted
priority:
created: 2026-12-24
completed:
related: [T-180, T-190, T-206]
---

## What happens

A theme whose tokens read each other in a circle (`--sf-text-xl` reads `--sf-text-lg`, which reads
`--sf-text-xl`) installs and builds with no warning. By CSS's rules none of them then has a value, so
their classes and every rule reading them lose what they set. Installing refuses a main theme that
leaves the same token out, for the same loss.

## What should happen

As for a theme's parts, where one that reads itself, directly or through others, is left out with
a warning naming the loop (`themePartsCss.ts`): the build leaves it out and warns, so an install
refuses the file. A main theme's token with a default then takes it.

To settle: a circle across a theme and its parent. Tokens pass down the page, so a child setting only
`--sf-text-lg` to read `--sf-text-xl` makes a circle in its own area when its parent's `--sf-text-xl`
reads `--sf-text-lg`, with neither file wrong alone.

## How to see it

Set those two tokens to read each other in a theme file and build it: the stylesheet holds
`--sf-text-xl: var(--sf-text-lg)` and `--sf-text-lg: var(--sf-text-xl)`, and the pass finds nothing.
Found by T-180's review; the gap is older than the install.
