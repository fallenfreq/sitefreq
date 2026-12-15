---
id: T-185
name: 'Theme data shape'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-15
completed:
related: [T-001, T-002, T-007, T-083, T-116, T-160, T-179, T-180]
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

**First step** (done 2026-12-15; the outcome is "The plan so far", below): a table of the root
theme's rules by shape, for the owner to agree row by row:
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

## The plan so far

Agreed with the owner on 2026-12-15, before review. A review in a fresh session comes next, and
may change it.

**What others do.** WordPress's site editor, Webflow and Shopify all give non-coders a fixed list
of things to style, and none lets them write a selector. WordPress: the whole site, a fixed list
of elements, blocks (components), elements inside a block (one level), a block's named variations,
and a short list of states; a component's own state (`-current`) has its selector written by the
component, and the theme only names it. Webflow: a class, a combo class (classes stacked), or a
class inside another, each keyed by breakpoint and a closed list of states that includes
`before`, `after` and `placeholder`. Shopify: the theme declares typed settings, merchants set only
values. In each, a value is a literal or a named reference (a preset or variable).

**The model.** A rule is stored in a domain shape (what it styles, its conditions, its decoration,
the property and the value), named with the CSS spec's terms. Not a CSS AST: even a subset of one
can combine its parts any way, so it can't hold rules to a closed list, and none of the products
above stores one. Few shapes now keep the editor simple and quick to learn; the design grows
without changing what is stored: a new state, decoration or element is a row in its list, and a
new shape is a new table.

**Shapes on the closed list:**

- **Classes**: one or more vocabulary classes. States are the vocabulary's state classes, which
  carry their own pseudo-class.
- **Element + classes**: an element from the list with `sf` or another class. Never an element on
  its own: only the reset styles bare elements, and the reset is fixed, not theme-editable (T-083).
- **Decoration**: `::before`, `::after` or `::placeholder`.
- **Inside**: one ancestor (classes, or element + classes), then the target. One level, as
  WordPress's elements in a block and Webflow's class inside a class.
- **Except**: classes the rule skips (`:not`), one level. The CSS made from it never adds weight
  (it goes in `:where`); `:where` is the generator's, never something the editor shows, as it
  carries no meaning, only weight.

**Values.** A builder with the least math the root theme needs: a number with a unit, a token
(with a fallback), plus, minus, times and `min`, nested at most two deep. Measured: 53 rules use
math, 37 one level and 16 two (text padding's `padding + min(0.25em, padding)`, and the focus
line's gap); nothing deeper, and no divide, `max` or `clamp`. Colours nest deeper (up to four:
the tint and text-colour recipes, with `color-mix` and relative `oklch`), and 345 rules wrap a
token in `rgb(…)` only because colour tokens are stored as bare "r g b" numbers: the next table,
with recipes and their notes.

**The root theme's rules, by family** (678; "C" a class, "E" an element):

| Rules | Shape                                            | What it's for                                                                        | Plan                                                                                                                                   |
| ----: | ------------------------------------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
|   440 | `.C`, `.C.C`, `.C.C.C`                           | Classes, states among them                                                           | Classes                                                                                                                                |
|    56 | `E.C`, `E.C.C`                                   | An element wearing a class (`button.sf`, `select.sf-field`)                          | Element + classes                                                                                                                      |
|    41 | classes + `::before` / `::after`                 | Glow round a selected or current loud box; ring on a selected swatch                 | Decoration                                                                                                                             |
|     2 | `.sf-field::placeholder`                         | A field's placeholder text                                                           | Decoration                                                                                                                             |
|    41 | ` .C`, ` .C::after`, ` E` after a class          | A pinned column's edge shadow in a scroll area; headers in a depth-1 box; `pre` code | Inside; inner elements wear `sf` (`th.sf`, `code.sf`)                                                                                  |
|    16 | `:where(:not(.sf-icon, .sf-switch))`             | Text padding on controls, but not icon buttons or switches                           | Except                                                                                                                                 |
|     9 | `:focus-visible` written out                     | Focus ring on fields, swatches, errors                                               | The state class `sf-on-focus`, whose rules already apply under `:focus-visible`                                                        |
|     1 | `.sf-content-frame:focus-within`                 | The frame lights while something in it has focus                                     | A new state class with `:focus-within` (agreed; its name goes to the owner)                                                            |
|     1 | `.sf-swatch:enabled`                             | Room round a swatch that can be pressed                                              | `button.sf-swatch`                                                                                                                     |
|     1 | `::-webkit-scrollbar`                            | Hides a row's scrollbar                                                              | Dropped if `scrollbar-width: none`, set beside it, covers the browsers supported (to check)                                            |
|    10 | `:has(.sl-pin-…)` on a scroll area               | An edge holding a pinned element drops its fade                                      | Behaviour: the scroll area's fixed CSS                                                                                                 |
|    32 | `.sl-scroll-frame:has(> .sl-scroll-x…)::before`  | Arrows on a scroll frame's edges                                                     | The component sets `sf-is-overflow-*` on the frame too (it sets them on the scroll area today); the pin exception is fixed CSS         |
|     2 | `.sf-divide-y > * + *`                           | A line between children                                                              | The between-children selector is fixed CSS; the theme sets the line through a part                                                     |
|     1 | `tr:last-child td`                               | No line under a table's last row                                                     | A between-rows line, as the dividers                                                                                                   |
|     3 | `button.sf-switch:is([role="switch"])`           | The attribute only adds weight over `button.sf`                                      | `button.sf.sf-switch`, the same weight                                                                                                 |
|     2 | `input.sf:is([type="checkbox"], [type="radio"])` | Checkboxes and radios sized to the text                                              | Fixed CSS: how the system behaves, not a look                                                                                          |
|    10 | bare `table`, `td`, `th`                         | Every table's lines and padding                                                      | `table.sf`, `td.sf`, `th.sf` (T-083)                                                                                                   |
|     2 | `a:where(p *, li *, … h6 *)`                     | Links in running text                                                                | `a.sf` becomes the text-link look (T-083)                                                                                              |
|     8 | `.sf-depth-N:where(…12 targets…)`                | Text padding on a box with a depth that holds text                                   | **Open**: a depth's even padding is in a later layer and beats the text padding, so it's repeated per depth: a padding design question |

**Still to settle:** the depth padding (above); colour values, recipes and where notes live (the
next table); then the SQL tables, made from the agreed shapes.

It comes before T-179: theme files and their import (T-180) take this shape, and from the first
release (T-160) the file format is public.
