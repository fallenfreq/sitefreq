---
id: T-235
name: "A box in a stacked layout can't reach the page's edges"
epic: Layout
type: feature
state: unstarted
priority:
created: 2026-12-25
completed:
related: [T-230, T-261]
---

**Who it's for and the problem.** Page authors and the app's own screens. A box can reach its
inset's edges (`sl-bleed`) only as the inset's own item (side-margins.md). Once a layout such as a
split or Columns has stacked on a phone, its items span the inset line to line, but a box inside them
can't go on to the edges: a picture in a two-column section can't go edge to edge on a phone, and
since T-230 the admin pages' lists, which sit in the admin pages' side nav, stay inside the page's
margins on a phone (agreed by the owner as a limit until this, 2026-12-25). Before T-230 they reached
the screen's edges. A stored page shown in a side nav (the docs, if they become its next use) can't
bleed either.

**What it should do.** Let a box inside a layout that has stacked, straight in an inset, reach the
inset's edges, so the admin lists can again (their phone-only code was taken out in T-230, and comes
back through this). What it means for a box that isn't stacked, and for boxes deeper inside, to be
settled first.
