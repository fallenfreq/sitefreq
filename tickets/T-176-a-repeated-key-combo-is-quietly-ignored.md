---
id: T-176
name: A repeated key combo is quietly ignored
epic: 'Split: site from platform'
type: bug
state: unstarted
priority:
created: 2026-12-14
completed:
related: [T-175]
---

## What happens

`addKeyCombo`, which a site imports, ignores a combo that's already been added: the first function
keeps it, and the only sign is a `console.log`. A site whose shortcut clashes with another (its
own, or one the platform adds later) finds its key does nothing, or does something else.

## What should happen

To be decided. Startup refuses a site's other mistakes with a message naming them, rather than a
page that silently does the wrong thing (docs/sites.md, "What startup refuses"); a repeated combo
could be refused in the same way.

## How to see it

Call `addKeyCombo` twice with the same combo: the second function never runs.
