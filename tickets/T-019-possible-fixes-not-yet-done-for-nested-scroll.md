---
id: T-019
name: 'Possible fixes (not yet done) for nested scroll areas'
epic: Layout
type: bug
state: unstarted
priority:
created: 2026-09-23
completed:
related: []
---

**Possible fixes (not yet done)** for nested scroll areas (scroll-areas.md, "Caveat — nested
scroll areas"), to be settled in a session of their own:

- _Composable reports pinned edges_ — works in today's browsers. `useScrollOverflow`
  already runs on every scroll area; it can find the pinned elements whose nearest scroll
  area is its own element and report `sf-is-pinned-*` facts on the scroll area alongside
  `sf-is-overflow-*`. Fade and padding rules then compound two classes on one element
  (no `:has()`), and the pinned-element treatment reads a bridge variable that every
  `sl-scroll-*` resets, so the nearest scroll area always wins. Authors bind one class
  object from the composable instead of listing classes. Trade-off: the flush pinned edge
  waits for JS, so a small layout shift on load.
- _CSS scroll-state container queries_ (`container-type: scroll-state`,
  `@container scroll-state(scrollable: right)`) resolve against the nearest scroll area
  natively, removing the caveat and the JS composable. Chrome/Edge only;
  switch once Safari and Firefox ship it. Needs `@container` support in the generator.
