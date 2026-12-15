---
id: T-185
name: 'Theme data shape'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-001, T-002, T-007, T-116, T-160, T-179, T-180]
---

## Who it's for and the problem

A theme is stored as single rules: a CSS property, a value, and a selector made from classes, an
element and a pseudo field meant for states like `:hover`. The root theme doesn't fit that shape,
so the seed works around it. Measured on the seed on 2026-12-15 (678 rules):

- 102 rules put a whole selector in the pseudo field, such as ` .sl-pin-right::after` or
  `:has(.sl-pin-left):has(.sl-pin-right)`.
- 85 rules style an HTML element through the seed's trusted path, which skips the list of
  elements a theme may style.
- About 460 comment lines in the seed give the reasons for values, mostly for recipes: groups of
  rules one function makes, such as the tint steps for every colour. The database can hold
  neither the recipe nor its reason.

A theme editor will edit themes in the database, so code can't stay the root theme's source.
The owner's view (2026-12-15): people should be able to view a theme's rules, and its notes
belong in the format so they travel with it, rather than keeping two places.

## What it should do

Design how a theme is stored, with a theme editor in mind, and settle it with the owner before
any code:

- Selectors in a real shape of their own, not text in the pseudo field.
- Notes on tokens, rules and groups (the W3C design tokens format gives each token and group a
  `$description`).
- Groups, so one note and one change cover what a recipe makes today.
- Whether every theme, the platform's own too, goes through one set of checks.

It comes before T-179: theme files and their import (T-180) take this shape, and from the first
release (T-160) the file format is public.
