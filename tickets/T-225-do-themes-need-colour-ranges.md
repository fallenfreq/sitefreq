---
id: T-225
name: 'Do themes need colour ranges?'
epic: 'Ideas, not decided'
type: chore
state: unstarted
priority:
created: 2026-12-23
completed:
related: [T-088, T-192]
---

**Who it's for and the problem.** The owner asked (2026-12-23, during T-192) whether the colour
ranges (`--sf-primary-1` to `-9`, `--sf-surface-0` to `-9`) are needed: Root reads only a few of
their steps (the brand's fill from one, the page and raised surfaces from two), and a step named in
a component or a page doesn't follow a theme that changes what the step is. The editor's colour
picker offers every step to page authors.

**What it should do, if wanted.** Settle who the ranges are for (theme authors working out their
colours, page authors picking one, or nobody) before changing them, with how other systems do it.
