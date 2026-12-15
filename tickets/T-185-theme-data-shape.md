---
id: T-185
name: 'Theme data shape'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-15
completed:
related: [T-001, T-002, T-007, T-083, T-116, T-160, T-179, T-180, T-186]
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
  Refined by the owner on 2026-12-15 (facets review, F3): the format maps what the classes
  authors already write say, and never asks components for a new class when fewer classes state
  the same fact. So a rule may look at one other element's classes, as fixed shapes: inside (an
  ancestor wears them) and `:has()` (a child or something within wears them), one step, classes
  picked from the list, never selector text.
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

## Facets (proposed 2026-12-15, before review)

**The problem.** The root theme passes values between its rules through `--sfx-` parts written by
hand: of its 646 rules, 112 set a part and 131 read one. Nothing in the data knows a part exists,
what it's for, whether it passes to boxes inside, or its default (written again in every read).
A theme editor on these tables would make people write and wire custom properties. The owner
(2026-12-15): `--sfx-` should be invisible in the editor, and the concept generic, so a theme
other than ours can make its own.

**Why parts exist.** A box can be in error and targeted at once. If each class set `outline`,
one would win whole and the box would lose its dashes or its thickness, so each combination
would need its own rule. Instead error sets the line's colour and dashes, targeted its thickness
and alpha, and one place draws the outline from whatever is set: any combination works with no
extra rules. Today's parts do three jobs: pieces of one look (the line, a fill, text); a value a
box has that boxes inside read (the surface colour, a depth's corner radius); and which meaning
wins (a surface draws "the fill if there is one, else mine"). The layout channels (`--sf-gap`,
`--sf-padding`, set by spacing, size and depth classes and read by layouts) are already the same
idea in the spec.

**The model.** A theme holds three kinds of thing (working names; the owner names them):

- **Facet**: a named value an element carries. It has a note (what it's for), a type from a
  closed list (colour, length, number, percentage, a keyword from a list), a default, and whether
  boxes inside take it on. Every plain CSS property is a built-in facet, drawn as itself, so a
  simple look ("loud text is bold") needs nothing more. A theme adds its own facets where one
  property is made from several meanings. A theme built on another sets that theme's facets. The
  facets the app's fixed CSS reads (the layout channels, the line's width and gap, the ring's
  alpha) are the spec's: every main theme gives them a value.
- **Setting**: a class shape (from the closed list) sets a facet to a value.
- **Drawing**: on a class shape, a CSS property made from facets, tokens and numbers. A facet
  read with nothing set gives its default, so no fallback is written at each read.

**Three rules:**

1. **A class says what it means.** Where a property is made from more than one meaning, each
   meaning's class sets facets and one drawing makes the property. Two meanings then never fight
   over a property; where two set the same facet, the layer order decides, as today (a state
   beats a context: what a person does shows over a fact).
2. **Values pass down, never up.** A box's facet reaches boxes inside it, which takes the place
   of ancestry selectors (a scroll area with hidden content to the left sets a facet its pinned
   element's edge shadow reads). A fact that has to go up or sideways ("this scroll area has a
   pinned child", "the frame's scroll area has more to the left") is a class the component sets,
   since the component knows it.
3. **A setting or drawing can depend on a browser state** from a closed list (hover, focus,
   focus within…), as WordPress and Webflow do.

**What the editor shows.** Everyone: each class's settings ("Error → line colour: danger ink").
Theme makers also: the facets and drawings, and adding a facet. The generated CSS still uses
custom properties (generated names, registered with `@property` from the facet's type, default and
whether it passes down); nobody writes or sees them.

**Prior art (to check).** Tailwind makes `box-shadow` from a ring's colour and width set by
separate classes, and `filter` the same way. Material Design's component tokens ("filled button →
container colour") are the version for non-coders: its theme builder never shows CSS.

**Expected to change in the plan (to prove):** the depth padding (depth and size set the amount,
a box of text its room for letters, one drawing makes the padding; nothing repeated per depth);
Except goes (icons and switches set the room to none instead of being skipped); Inside may go
(rule 2); findings 10, 15 and 9 shrink. Findings 1 and 2 are rule 2's component classes; 3 is
rule 3.

**Open:** how rule 3 sits beside the state classes, which an element wears to show a state
(context-and-states.md): two ways to show hover would break "one way". Whether every rule of the
root theme fits the three rules is the next step, after review.

**Review of the facets design (2026-12-15).** Sound and well known (Tailwind's composed
properties, the spec's layout channels and colour pairs); 5 design findings and 13 patches. Taken
one at a time with the owner:

- **F1, agreed** ("go ahead with that and see how it goes"): a drawing is one formula and the
  list of class shapes it's drawn on; the generator writes it on each, in that shape's layer.
  Settings never carry a drawing (hover only sets facets). Within a theme a property is drawn or
  plain, never both; the editor refuses a plain setting of a drawn property. Cost: in the root
  theme every `background` (42) and `color` (22) becomes a facet setting, `color: inherit`
  included.
- **F2, agreed**: a facet can be unset, and unset is a meaning (a surface draws "the fill if
  there is one, else mine"; the spec's layout channels have no default, and each reader gives its
  own, essentials/spacing.md). Most facets have a default; only those where absence means
  something are unset, and reading one can give a short "or else" chain (current's edge: the
  fill's edge, else the colour's ink, else the brand's). A fallback that differs by reader is that
  chain, or a setting in the lowest layer.
- **F3, agreed with a different fix**: a part can pass a value down, but can't switch a look on
  or off (style queries and `if()` aren't in Safari 17.4 or Firefox), so rule 2 can't replace
  relations. The review's fix (components set new classes, e.g. `sf-is-sticky` on every pinned
  cell) was rejected by the owner: the classes already say it (`sf-is-overflow-right` on the
  scroll area, `sl-pin-right` on the cell). Relations stay as fixed shapes, inside and `:has()`
  (the direction, above). Measured uses: inside ~40 (pinned cells' shadows, `th`, `code`), `:has(>`
  a child `)` ~30 (the frame's arrows), `:has(` within `)` ~10 (an edge with a pinned element),
  and 2 rules two steps deep (the frame has a scroll area that has a pinned element on that edge):
  a one-step form or the owner's call, while mapping. First-review findings 1, 2 and 4 become
  mapping work; their layer is first-review finding 10.
- **F4, agreed**: rule 3 is dropped. A theme rule never names a browser state; states come only
  through the state classes, which carry theirs (`sf-on-hover` → `:hover`, `sf-on-focus` →
  `:focus-visible`), so the author writes one class and nobody types `:hover`
  (essentials/context-and-states.md, "Which states an element shows"). One exception, the spec's
  own: focus, only on a rule that replaces the browser's focus outline (the ring round the line
  of error, warning, targeted, a hovered swatch: 4 rules). Of today's other 5 `:focus-visible`
  rules, 3 need no condition (same result) and 2 (a quiet field's text while typed in) become
  `sf-on-focus`, which every app field wears; a field without it keeps quiet text while typed in.
  `:focus-within` is the state class already agreed; `:enabled` stays first-review finding 14.
- **F5, closed: not a theme data matter.** A page author's toolbar shadow (`sf-shadow-*`)
  replaces the theme's whole `box-shadow`, focus ring included (today's accepted limit). Only the
  toolbar writes these classes. Owner: the theme data doesn't change to suit toolbar classes; the
  page editor changes so people style through themes and sub-themes, not overrides (T-186).
  Kept from F5: the spec's parts the data must know, with fixed names, which a theme reads but
  doesn't declare: the layout channels, the colour pairs' see-through amounts and the three parts
  the app reads.

**The review's 13 patches**, sorted with the owner's agreement (2026-12-15). The full report is
kept outside the repo, at ~/cfp-stack-parked/t185-review/review-2-facets-2026-12-15.md.

Technical, settled by Claude (listed here, no decision needed):

- P1: parts are registered with `syntax: '*'` and whether they pass down only (a typed
  `@property` needs a fixed starting value, and would turn `em` into pixels for boxes inside);
  the type lives in the editor, and the generator writes the default at each read. Proved in
  Chrome while mapping.
- P4: a `::before`/`::after` rule that reads a part that doesn't pass down gets `inherit` for it,
  written by the generator (as the glow does by hand today).
- P8, a bug today: a passed-down part crosses into a section wearing another theme's class (the
  surface colour); the generator unsets passed-down parts where each theme starts.
- P10: for a part that passes down, the nearest box that sets it wins, whatever its layer.
- P11: the spec's parts the app reads have an unset value (themes/README.md); the layout channels
  are set by classes, not themes.
- P12: generated part names need a prefix of their own (the fixed CSS already uses `--sfx-`);
  the spec's parts keep their names. The prefix goes to the owner.

For the owner, one per message:

- P2 + P13: a theme built on another isn't recorded (no base theme in the data), parts are
  page-wide, so two themes' parts can clash and a stacked theme can do nothing.
- P3: the list of value types (the review suggests the W3C design tokens format, 2025.10) and
  colours held as whole colours.
- P5: an icon button's padding (`.sf-icon` loses to `button.sf` on specificity).
- P6, with first-review 13: text padding reaches bare `p`, `li`, `blockquote`.
- P7: nested scroll areas and a passed-down "hidden on this side".
- P9, with first-review 10: pinned rules' layer, so a pinned cell keeps current or selected.

**Next:** take the six above with the owner, then write the design up again in plain terms
(below), then map the root theme's rules onto it.

**Words (owner, 2026-12-15):** "facet", "setting" and "drawing" above were coined and are
dropped. The design uses the glossary's token and part, and CSS's own inside (descendant) and
`:has()`; a written-up version uses those.

## First review's findings (2026-12-15), parked

A review of "The plan so far" found 17 issues. The owner parked them all (2026-12-15) while the
`--sfx-` parts are redesigned as facets, the higher-level concept the editor shows instead of
custom properties ("sfx should be invisible"), since that design may make several of them moot.
Each is re-checked against the new design before it is picked up. Foundational ones:

1. The frame's arrows: putting `sf-is-overflow-*` on `sl-scroll-frame` fades the frame (the
   classes draw a mask), against essentials/scroll-areas.md. The frame needs a fact of its own.
2. A pinned edge's `:has(.sl-pin-*)` rules restore the other edge's gradient, which is the
   theme's look, so they can't be fixed CSS; the review suggests each edge's fade as a part.
3. `:focus-visible` → `sf-on-focus` loses focus on elements without the class (colour picker
   swatches; the line's focus ring); the review suggests browser states on any shape.
4. Inside is an ancestry shape, against the direction; 36 of its 41 rules style content under a
   pinned element, which `sf-is-sticky` set by the component could carry instead.

Patches:

5. `scrollbar-width` needs Safari 18.2; the floor is 17.4, so `::-webkit-scrollbar` stays.
6. Nothing writes `sf` on table cells (editor, admin tables); `border-collapse`/`border-spacing`
   are behaviour (fixed CSS); the last-row line and cells' `border-bottom` contradict each other.
7. `a.sf` as the text link contradicts its link-button rules (T-083's marker); the text-link look
   would reach every `a.sf`, not only running text (new behaviour); the link mark writes no class.
8. `button.sf.sf-switch` is refused by the rule check (two element markers).
9. `span.sf-loudness-3` has no shape (`span` isn't on the element list).
10. The plan doesn't say which classes set a rule's layer for Inside and the new state classes:
    36 pin rules would move to `sl-layout`; the content frame's focus-within would beat
    `sf-loudness-1`'s and `sf-is-contained`'s border colour.
11. Parts aren't inherited, so a between-children part set on the list can't reach its children.
12. `pre.sf code` → `code.sf` mixes two meanings; `pre code { font-family: inherit }` belongs in
    the reset.
13. "Never a bare element" contradicts themes/README.md (a theme may style elements); add to
    T-083's spec edits. The depth padding's targets include bare `p`, `li`, `blockquote`.
14. `:enabled` → `button.sf-swatch` gives a disabled swatch the margin (new behaviour).
15. The value builder: padding-block divides and groups (`(1lh - 1em) / 2`); 65 values read a
    part or `--sf-padding` with a fallback; keywords, `content` strings, shorthands, gradients,
    comma lists, `translateY`, `blur`. The review suggests typed slots per property.
16. Prior art: Webflow's states have no before/after (they are hover, pressed, visited, focus,
    focus-visible, focus-within, placeholder, first/last/nth-child) and it nests a tag in a
    class, not a class in a class; WordPress styles bare elements and has breakpoints; all three
    products offer raw CSS beside their fixed list.
17. Counts: the rgb(…) wraps are 258 rules (345 was occurrences); "102" gives 117 (101 without
    Except); the 678 include the dark theme's 32.

Checked and correct: the shape table's counts, every family row, the element list, 53 rules with
math and no `max`/`clamp`, Except adding no weight, Inside keeping the ancestor's weight.

It comes before T-179: theme files and their import (T-180) take this shape, and from the first
release (T-160) the file format is public.
