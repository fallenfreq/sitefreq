---
id: T-006
name: 'An IDE linter'
epic: Bigger work
type: feature
state: unstarted
priority:
created: 2026-11-02
completed:
related: [T-083, T-194]
---

**An IDE linter** (later) checks pages, screens and components written in files, with every
rule that can break there. It's a thin ESLint plugin: its element and CSS rules call the core,
ESLint's Vue and HTML parsers read the code, and ESLint shows the results and holds the
settings. The component store runs it when a component is added. It checks code, so nothing
checks the page as drawn.

**`prefer-theme-look`** (a suggestion, agreed with the owner in T-083, 2026-12-17; built with the
linter, as only hand-written HTML can break it: the editor draws `sf` on every element it makes): an
element on the design system's `ELEMENTS_WITH_A_THEME_LOOK` not wearing `sf`. Its message: "This
element doesn't wear `sf`, so the theme doesn't style it". None for `sf` on an element off the list,
nor on `div` or `span`. On by default; ESLint's config turns it off, and its comment for one line,
as a bare element is a choice (a nav bar's list). A code block's `code` inside `pre.sf` is the code
block's look (changing-the-vocabulary.md's exceptions), so it isn't flagged. Most of the app's links
are `<RouterLink>`, which draws an `<a>`, so the linter takes it as one. Tests: a hand-written
`<table class="sf"><tbody>` is flagged.
