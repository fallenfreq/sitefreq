---
id: T-221
name: 'A theme value in no known form says "Invalid input"'
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-180, T-179]
---

## Who it's for and the problem

Theme authors. A value that fits none of the theme file schema's forms (T-179) gives zod's bare
"Invalid input".

## What it should do

Part 1 of T-180. The message names the form meant, told by the key only it has (`unit`,
`colorSpace`, `function`, `token`, `part`…), and gives that form's reason alone ("cqw isn't a unit
a theme may use"), as better-ajv-errors does for JSON Schema (owner, 2026-12-16).

## Progress

- Built, 2026-12-22 (uncommitted): each value union's message names the form its own key says it
  meant and gives that form's reasons alone; the forms are read off the union. An accepted limit
  (owner, 2026-12-22): zod lets a union's message say only what, not where, so a fault nested
  inside a value says its place in the text (`args.0: …`) at the value's own place.
