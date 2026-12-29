---
id: T-321
name: 'Code with more to scroll to fades at that side'
epic: Editor
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-304, T-318]
---

## Who it's for and the problem

People reading a page, and authors in the code view. A line of code too long for its block scrolls in
it (T-304). The Data page's code box is a scroll area that marks the sides with more
(`sf-is-overflow-*`), so the theme fades them. A code block on a page and the code view scroll without
the mark: a line cut off is the only sign.

## What it should do

- A code block on a page, in the editor and published, and the code view mark the sides with more, for
  the theme to show.

Questions when picked up:

- The scroll area is best the `code` inside the `pre`: the block keeps its padding and background, and
  only the code fades (scroll-areas.md, "Keep the box and the scroll area apart"). Then the Data page's
  box needs no scroll area of its own.
- A published page draws a code block as plain HTML: a component could draw it (`vnodes`, as component
  blocks are), and the editor needs a view of its own for it. The two must draw the same.
