---
id: T-164
name: 'Split, later: the design system on its own'
epic: 'Split: the design system on its own'
type: feature
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-122, T-151, T-158, T-159, T-160, T-161, T-162, T-163, T-165, T-295]
---

A placeholder for one stage of the platform split. The stages, in order: the site apart from the platform (T-165, then T-151 to T-158), safe setup and themes (T-159), a release others can install (T-160), Somefreq as an outside site (T-161), updating a site (T-162), setting up a site (T-163); the design system on its own comes later (T-164). When a stage starts, its part of the plan is checked against the code of the day and cut into session-sized tickets, and this one is closed.

Agreed: later, not now. The design system (its spec and the spec's data) gets its
own repo so other projects can adopt it, as T-122 ("The system on its own") imagines. The line it
is cut along is drawn in stage 1, as one package nothing reaches into (T-151), so this stage
moves that package and the spec pages out. The plan has no part for it.

Found while drawing the line (T-151), for this stage to sort out as the spec's pages move:

- The glossary moved into the package whole, but 9 of its terms are the platform's (the 6 of kind
  `editor` and the 3 of kind `root-theme`): moved by T-295, with the validator and the tools'
  helpers, which stay the platform's (owner, 2026-12-27).
- The spec's written rules don't move its version (an accepted limit of T-295): to decide here, when
  another platform first relies on it.
- `docs/design-system/` also holds pages that are the platform's: the root theme's
  (`themes/root-theme/`) and the maintainers' how-it's-built page.
- One docs rulebook (`docs/README.md`) and one glossary page serve both the spec and the platform.
  Once the spec has its own docs, the platform's refer to them rather than repeat them.
