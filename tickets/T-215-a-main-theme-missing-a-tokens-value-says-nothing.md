---
id: T-215
name: "A main theme missing a token's value says nothing"
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-180, T-206]
---

## Who it's for and the problem

Theme authors and admins. A main theme must set every token with no default (T-206), or the
classes made from it are missing; nothing says so.

## What it should do

Part 1 of T-180, item 3. Advice in a build, naming the tokens, run on the first theme in the
list (the one the defaults fill). "No parent" is the install's test, in T-180's Part 3.

## Progress

- Built, 2026-12-22 (uncommitted): the build advises the main theme (the first in the list),
  naming each token with no default that it doesn't set or whose value is left out.
