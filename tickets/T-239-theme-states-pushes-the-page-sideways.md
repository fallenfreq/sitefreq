---
id: T-239
name: 'Theme states pushes the page sideways'
epic: Small clean-ups
type: bug
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-230, T-232, T-260]
---

**Who it's for and the problem.** Admins on the Theme states page. Its grid of every state is about
4,500px wide, and the whole page scrolls sideways with it, the site's header, the admin nav and the
footer included, at every screen width. Every other wide list sits in a scroll area and scrolls in
its own box.

**Why it's like that.** The page measures each cell's contrast with axe-core, and axe can't measure
what's scrolled out of a scroll area. Measured on 2026-12-26 (Root, dark, a 1728px screen), with the
grid put in a scroll area: 1,399 cells came back "Needs review" ("partially obscured by another
element"), against 101 with the page scrolling.

**What it should do.** The grid scrolls in its own box, as other wide lists do, and every cell is
still measured. A way to try: measure the box a screenful at a time, scrolling it between runs.
