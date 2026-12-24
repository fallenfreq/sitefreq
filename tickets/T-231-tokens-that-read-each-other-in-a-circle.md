---
id: T-231
name: 'Tokens that read each other in a circle'
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-24
completed: 2026-12-24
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

A child's token can also close a circle through its parent's or the main theme's, as theirs are set
on the child's area too: Root's `--sf-primary` reads `--sf-primary-4`, so a child setting
`--sf-primary-4` from `--sf-primary` emptied the featured button's fill (Chrome, 2026-12-24). It's
found when the child is checked, and is the child's to fix, as its parent's release was sound
without it (owner, 2026-12-24).

## How to see it

Set those two tokens to read each other in a theme file and build it: the stylesheet holds
`--sf-text-xl: var(--sf-text-lg)` and `--sf-text-lg: var(--sf-text-xl)`, and the pass finds nothing.
Found by T-180's review; the gap is older than the install.

## Done

2026-12-24, in 4.0.0 before it's live, as it's a new refusal (`api/src/domain/tokenLoops.ts`).

Accepted limits:

- A later release of a parent may read a token its child sets from it, which closes a circle that
  wasn't there when the child was installed. The build then leaves the child's token out with its
  warning, as for any conflict that comes with a parent's new release.
- A theme a page's author puts inside another it isn't built on isn't checked against it.
