---
id: T-185
name: 'Theme data shape'
epic: 'Split: safe setup and themes'
type: feature
state: started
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

Design how a theme is stored, and settle it with the owner before any code. The owner's direction
(2026-12-15):

- **Themes are styled by people who don't code**, in a theme editor that is as simple as it can
  be. So every rule fits a closed schema: fixed shapes, each with a meaning the editor can offer,
  check and store. No raw CSS or selector text. This is why themes started as tokens and classes
  only, with no ancestry selectors; the root theme's rules that went past that broke the model
  without a schema for them, and are breaks to fix, not reasons to widen the format.
- **Stored in SQL by proper database design**: themes, tokens, rules, a rule's parts and the
  relationships between rules as related tables, so a theme can be queried ("every rule that
  styles cards, in every theme"). Notes are columns. JSON is only the file a theme travels as
  (T-179).
- The spec's "where a theme is stored is up to the app" only keeps the design system usable
  without the platform; it doesn't free the platform from the design system's model.

Ruled out: keeping the root theme written in TypeScript with theme files made from it (a theme
editor edits the database, so there would be two sources), and storing rules as CSS text (a
non-coder can't edit it, and nothing would hold rules to a schema).

**First step:** a table of the root theme's rules by shape, for the owner to agree row by row:
what each shape is for, whether it fits the original model (tokens, classes, states,
decorations), and the proposal: a new named shape on the closed list, or a change that brings it
back inside the model (fixed CSS, a token or a part). Check first how theme editors for
non-coders define what can be styled (WordPress's site editor, Webflow). The closed list and the
tables follow from the agreed table. Measured 2026-12-15, the shapes in use ("C" a class, "E" an
element, then what the pseudo field holds), by count:

| Rules | Shape                                                                                                        |
| ----: | ------------------------------------------------------------------------------------------------------------ |
|   197 | `.C`                                                                                                         |
|   185 | `.C.C`                                                                                                       |
|    58 | `.C.C.C`                                                                                                     |
|    46 | `E.C`                                                                                                        |
|    10 | `E.C.C`                                                                                                      |
|    10 | `E`                                                                                                          |
|    41 | `.C.C` or `.C.C.C` / `::before` or `::after`                                                                 |
|    32 | `.C` / ` .C::after`                                                                                          |
|    28 | `.C` / `:has(> .C)::before` or `::after`                                                                     |
|    16 | `.C` or `E.C` / `:where(:not(.C, .C))`                                                                       |
|     9 | `.C`, `.C.C`, `E.C` or `E.C.C` / `:focus-visible`                                                            |
|     8 | `.C` / `:where(` a list of elements and classes `):where(:not(.C, .C))`                                      |
|     8 | `.C.C` or `.C` / `:has(.C)`                                                                                  |
|     4 | `.C` / ` .C`                                                                                                 |
|     4 | `.C` / ` E`                                                                                                  |
|     4 | `.C` / `:has(> .C.C)` or `:has(> .C.C .C)`, then `::before` or `::after`                                     |
|     5 | `E.C` / `:is([role="switch"])` or `:is([type="checkbox"], [type="radio"])`                                   |
|     2 | `.C.C` / `:has(.C):has(.C)`                                                                                  |
|     2 | `.C` / ` > * + *`                                                                                            |
|     2 | `E` / `:where(E *, …)` (text inside 14 elements)                                                             |
|     2 | `.C` / `::placeholder`                                                                                       |
|     5 | one each: `::-webkit-scrollbar`, `:enabled`, `:focus-within` on `.C`; `E.C` / ` code`; `E` / `:last-child E` |

Elements styled: input, textarea, button, a, summary, code, blockquote, ul, ol, pre, span,
select, hr, table, td, tr, th.

It comes before T-179: theme files and their import (T-180) take this shape, and from the first
release (T-160) the file format is public.
