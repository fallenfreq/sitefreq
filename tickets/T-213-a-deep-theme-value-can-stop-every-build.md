---
id: T-213
name: 'A deep theme value can stop every build'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-007, T-180, T-185, T-206]
---

## Who it's for and the problem

Site owners and admins. T-185's safety limit (8 levels and 300 pieces a value, "refused with a
plain message when a theme is installed or saved, against broken or hostile theme files") isn't
built. Checking a value walks it by recursion, so a value nested deeply enough throws before any
check reports it: a hostile file stops whatever reads it.

## Plan (draft, 2026-12-22)

- **One count, in a loop** (no recursion, so no depth can stop it): a value's levels and pieces,
  every word, number, separator and function a piece (agreed: T-185). In the theme file's schema
  (`themeFile.ts`), run on each value before the recursive value schema reads it, and stopping it
  on failure, with a plain message naming the limit and the value's place in the file.
- **In the shape step**, so it refuses a file whatever its version, as a safety check is never
  only a warning (agreed: T-206).
- **Only where values come in** (agreed: T-185: refused "when a theme is installed or saved"). Every way
  in goes through this schema: the seed today, the install (T-180) and a theme's save (T-007)
  later. Nothing at the database's edge or in the build (proposed, a change from this ticket's
  first text, which followed review 4 of T-180): a stored value over the limit has no way in, so
  that check has no case that can happen.
- **Tests**: Root's largest values pass (5 levels, 74 pieces, T-185); 9 levels and 301 pieces are
  refused with the message; a value nested 100,000 deep is refused without a crash.
