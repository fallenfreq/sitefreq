---
paths:
    - client/**
    - design-system/**
    - api/src/domain/**
    - api/src/routes/themes/**
    - api/src/server/stylesheet.ts
    - api/src/node/seed.ts
    - api/test/nodeViewSelectors.test.mjs
    - docs/design-system/**
    - docs/editor.md
---

The design system's spec is `docs/design-system/README.md` and its pages; its open work is the
tickets (`pnpm tickets`), and where to resume, `tickets/README.md`, "Current state (resume here)".

- Before writing in its docs, find the paragraph's kind and write it in that kind's home
  (`docs/README.md`, "The design system's docs"): no names, dates or history on any page, and on
  spec pages no code file names or `--sfx-` parts but the three the app reads
  (`--sfx-line-width`, `--sfx-line-gap`, `--sfx-ring-alpha`) and the one it gives a theme
  (`--sfx-gap-beside`).
- Classes (and comments) state meaning; the theme decides the look.
- Theme, component and content authors work without knowing about each other
  (`docs/design-system/README.md`, "Three actors").
- A layout fix gets a layout check, its case on `/editor?seed=tests` (`client/README.md`,
  "Checks").
- No compat code below the browser floor (`client/README.md`).
