---
id: T-164
name: 'Split, later: the design system on its own'
epic: 'Split: the design system on its own'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-122, T-151, T-158, T-159, T-160, T-161, T-162, T-163, T-165]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

Agreed: later, not now. The design system (its spec, the validator and the design data) gets its
own repo so other projects can adopt it, as T-122 ("The system on its own") imagines. The line it
is cut along is drawn in stage 1, as one package nothing reaches into (T-151), so this stage
moves that package and the spec pages out. The plan has no part for it.
