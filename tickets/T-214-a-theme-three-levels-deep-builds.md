---
id: T-214
name: 'A theme three levels deep builds'
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-180, T-185, T-206, T-216]
---

## Who it's for and the problem

Theme authors. Themes stay two levels deep (T-185), but a build checks only that a theme's parent
is on before it, so a grandchild builds. Other items of T-185's "Limits and checks the app holds"
may not all be checked either.

## What it should do

Part 1 of T-180, item 2. Every item of T-185's list: which the pass already catches, and an
outcome in a build for the rest, by T-206's rule (kept if Sitefreq can still write it).

## Progress

- Built, 2026-12-22 (uncommitted); the audit of every item is
  `~/cfp-stack-parked/t214/audit.md`. Five weren't caught and can come from a file: a theme built
  on a child, a rule setting a formula part, a child making a property its parent makes, and a
  made property no rule makes are kept with a warning; a child's value for the whole theme for its
  parent's formula part is left out, as nothing reads it. A formula part with no formula has no
  real case (a part is a formula part by having one), so it isn't built. The tests' Trial is built
  on none, so its child is two levels deep. "A property its parent makes" counts a side's logical and
  physical names as one, by T-216's never-both rule (one meaning of meeting). Root and Dark build
  with no warnings.
