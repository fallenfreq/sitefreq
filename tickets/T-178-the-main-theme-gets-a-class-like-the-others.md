---
id: T-178
name: 'The main theme gets a class like the others'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-173, T-177]
---

## Who it's for and the problem

Every theme but the main one applies only inside an element with its class (`@scope`), the
nearest theme winning where they nest. The main theme applies to the whole page and has no class,
so inside a dark section nothing can switch back to the main look, and only a theme built as
"the root" can be the main one. Also, only the main theme's tokens make classes and editor
options: a spacing step only a later theme defines gets no class (measured in the plan's checks).

## What it should do

- The main theme (position 0, T-177) gets a class and is written like any other theme; any
  installed theme can be the main one. Root gets its own class in a migration.
- **Check first:** the platform's hand-written layout CSS comes after the database rules of its
  layer on purpose, to win ties. A scoped rule beats an unscoped one of equal specificity, so once
  the main theme is scoped its rules would win those ties instead (the plan reproduced this with a
  made-up rule; its real-page comparisons found no change). List the real overlaps and check saved
  pages before changing how it's written.
- The page needs the main theme's class from its first paint. The plan has startup put it on the
  document; also weigh writing the main theme for `:root` as well as its class, which needs no
  startup step (T-173: Safari waits for the theme).
- The CSS's classes and the editor's options come from every theme that's on, in order, not only
  the main one, without changing any theme.
