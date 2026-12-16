---
id: T-185
name: 'Theme data shape'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-15
completed:
related: [T-001, T-002, T-007, T-083, T-116, T-124, T-160, T-179, T-180, T-186, T-187, T-188]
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

## The design (written up 2026-12-15, reviewed the same day)

The third review's report is kept outside the repo, at
~/cfp-stack-parked/t185-review/review-3-design-2026-12-15.md. Every decision below is the owner's, from the sections after this one, which are the working
record: how each was reached, and its reasons. Where they differ, this section is current.

**What others do.** WordPress's site editor, Webflow and Shopify give non-coders a fixed list of
things to style; none has them write a selector, though all three also offer raw CSS beside the
list, which we don't. WordPress: the site, a fixed list of elements (bare ones included), blocks,
elements inside a block (one level), named variations, a short list of states, and fluid sizes (no breakpoints);
a child theme names its parent, and a child can't have children. Webflow: a class, a combo class,
or a tag inside a class, keyed by breakpoint and by states (hover, pressed, visited, focus,
focus-visible, focus-within, placeholder, first/last/nth child). Shopify: a theme declares typed
settings and merchants set values. Tailwind builds one property from several classes' values
(`box-shadow` from a ring's colour and width), which is how parts work here.

**What a theme holds.** Token values (the spec's tokens), parts of its own, and rules. A theme is
edited by people who don't code, so every rule fits a closed list of shapes, and nobody writes
CSS, selector text or a custom property name. Themes are stored as related SQL tables (themes,
tokens, parts, rules and their pieces), so they can be queried; notes are columns. A theme travels
as a JSON file (T-179).

**Parent and child.** A theme names the one theme it's built on, or none: none means a main
theme, and every other theme's parent is the main theme it stacks on. Two levels for now, so the
spec's dark version of a theme can't yet set that theme's own parts; it's
stored as a reference to one theme, so deeper chains can come later. A child sets its own parts,
its parent's and the spec's; what a part is (type, default, whether it passes down) is the
parent's. The database refuses to delete a part or a parent still in use. A child's class goes
only inside its parent's: a documented convention, not a check.

**What a rule styles.** One of these shapes, with classes and elements picked from lists:

- **Classes**: one or more vocabulary classes. A state comes only through a state class, which
  carries its own pseudo-class (`sf-on-hover` → `:hover`). A rule never names a browser state,
  except focus: a closed flag ("with keyboard focus") the editor allows only on a rule that
  replaces the browser's focus outline. The spec gains this exception (context-and-states.md,
  "Which states an element shows").
- **Element + classes**: an element from the list, wearing `sf` or another class. The list is
  T-083's (the elements that must wear `sf`) plus `div` and `span`, which may wear classes but
  needn't (`span.sf-loudness-3`; agreed 2026-12-16). Never a bare
  element: only the fixed reset styles those (T-083). Paragraphs, list items and quotes wear `sf`
  too, so a theme reaches them this way.
- **Decoration**: `::before`, `::after` or `::placeholder` of the element any shape styles,
  inside and `:has()` included (the frame's arrows, a pinned edge's shadow).
- **Inside and `:has()`**: one other element's classes, one step: inside (an ancestor wears
  them) or `:has()` (a child, or something within, wears them).

The plan's Except (`:not`) goes: icons and switches set "only an icon" instead (below).

**Parts.** A part is a named value an element carries: a note, a type, a default or none (unset is
a meaning: "the fill if there is one, else mine"), and whether boxes inside take it on. Every
property on the properties table is a built-in part, so a simple look ("loud text is bold") needs
nothing more.

- **A class says what it means.** Where one CSS property is made from several meanings (a box in
  error and targeted at once), each class sets its own part, and the theme makes the property from
  the parts in one place: one formula, and the list of shapes it's written on. Within a theme a
  property is made from parts or set plainly, never both: checked per longhand (a side's
  logical and physical names as one), per target (the element, or its `::before`/`::after`), and
  across a theme and its children.
- **No winner by accident** (a documented convention for now; the editor's check is T-188, as run
  on the mapped root theme it flagged 275 pairs, nearly all noise; owner, 2026-12-16) (third review, F3; agreed 2026-12-15, replacing "two classes never
  set one part to opposite meanings", which no editor could check). Two rules in one layer that
  set the same part on classes that can meet need one rule's classes to include the other's (a
  "both together" rule) or a higher order number on one class (vocabulary, cascade-layers.md,
  "Ties within a layer"). Otherwise the editor warns and offers the fix (a both-together rule, or
  a part each); the theme still saves. It needs the vocabulary to mark one-at-a-time groups
  (variants, sizes, depths, loudness, heading levels; owner-approved), so classes that never meet
  aren't flagged. `sf-is-error` gets a higher order number than `sf-is-warning`: a box with both
  shows as an error (today warning wins by the alphabet; new behaviour). Measured on the root
  theme's parts: 15 pairs flagged, all real meetings the alphabet decides (error and warning, a
  loud icon button's text, an avatar's fill under a loudness, a hovered and targeted swatch's
  line). If mapping shows the warnings are mostly noise even with the groups, the check goes and
  this stays a documented convention (owner). Text and icons keep a part each: what holds text
  sets "room for letters", `sf-icon` and `sf-switch` set "only an icon", and the padding is the
  padding plus the room for letters unless only an icon.
- **A part's value can be a formula over other parts** (third review, F2; agreed 2026-12-15).
  This is how a theme makes a look once and reuses it: "tint" mixes the tint colour into the tint
  base by 10% plus the step; a colour class sets the tint colour, hover sets the step, the dark
  theme sets the tint base once (today it repeats 24 rules to swap the base), and any property
  can read "tint". The stylesheet declares the formula as its own custom property on each shape
  that reads it, so it uses that element's parts, and a formula reading an unset part is unset and
  its reader's "or else" applies (written inline, the property turned transparent instead; Chrome,
  2026-12-16). The editor refuses a formula that reads itself. A recipe's reason is its
  formula's note, written once. Not functions with arguments: CSS's own (`@function`) aren't in
  Safari 17.4, and arguments would be a second way to state what classes already state.
- **Values pass down, never up.** A passed-down part reaches boxes inside; the nearest box that
  sets it wins. A fact that goes up or sideways ("this scroll area has a pinned element") is an
  inside or `:has()` rule, or a class the component sets. A part can't switch a look on or off (style queries
  aren't in the browsers supported).
- **A theme-wide value** (agreed 2026-12-16, found while mapping). A theme may give a part, its
  own or its parent's, one value for the whole theme: it takes the place of the part's default
  inside that theme, whether or not the part passes down. Stored as a theme's token values are; the
  stylesheet writes it where the theme starts, and each read's default reads it first. Why: a
  child sets parts only through rules on classes and can't change a parent's default, so dark's
  tint base, made from its page rather than white, had to be set again on every tinted shape (8,
  today 24 rules). A theme giving a named value once is how token formats and theme builders work
  (the W3C design tokens format, Material's theme builder).
- **The spec's parts** keep fixed names, and a theme reads them without declaring them: the layout
  channels (a theme sets them in its rules for classes, such as depth and size, never as token
  values, and reads them), the colour pairs' see-through amounts, the three parts the app reads,
  and the divider line, `--sf-divider` (agreed 2026-12-16), which the fixed between-children and
  between-rows CSS reads on each child or cell. Where it goes is the spec's (only between children,
  a hidden child leaves none: corners-lines-shadows.md); how it looks is the theme's, set on any
  shape: on the list or table for all its lines, on a combination (a quiet list), on a box around
  it (inside a menu), or on a child (the line under a header row); it passes down, so the nearest
  setting wins.
- **The stylesheet** makes a custom property for each part: `--sfp-`, the owning theme's class,
  then the part's name (`--sfp-theme-root-fill-alpha`; prefix agreed 2026-12-16: the spec's tokens
  are `--sf-`, the fixed CSS keeps `--sfx-`, and the spec's parts keep their names) (stable names, never ids, so theme files and the
  root theme's docs keep them), registered with `syntax: '*'` and whether it passes down; it writes
  the default at each read, `inherit` for a decoration reading its box's part, and unsets
  passed-down parts where each theme starts.

**Properties** (third review, F1; agreed 2026-12-15). A table lists the CSS properties a theme may
set, each with its value type, whether it passes down, and where it's allowed (any shape, or only
decorations: the spec lets a theme place only its own `::before`/`::after`). The editor offers a
class only these, and refuses a value of the wrong type. The list is made from the browsers' own
property data (@webref/css or mdn-data), not typed by hand. Why: the closed list covered the
rule's shape but not what it sets, so the editor couldn't say what a card can change or refuse
`color: 12px`; WordPress's theme settings and Webflow's style panel are fixed property lists.

**Values.** Typed by their property. The W3C design tokens format's types (2025.10), its
description holding the note, including its composite types for `box-shadow` (a list of
shadows), `border`, `transition` and gradients. Ours where it's too narrow for CSS: `em`, `lh` and
`%`, "the colour around it", unset, transforms, blur, a decoration's text, each property's
keywords, a maths builder (a number with a unit, a token, a part; plus, minus, times, `min`;
two deep), and CSS's own colour operations for any theme, not our recipes: mix two colours by a
percentage in a named colour space (`color-mix`), change a colour's lightness, strength or hue
(relative colour), and set its alpha. Colours are whole colours, stored as the W3C format's colour
object (colour space, components, alpha) and written out as CSS; a rule adds its alpha step to one.
An alpha is written as a mix with `transparent` (`color-mix(in srgb, colour 30%, transparent)`, the
same colour at 0.3 in Chrome; Safari 16.2 and later), never as relative colour: Safari before 18
can't take `currentColor` in relative colour (WebKit, "Safari 18.0"; caniuse: 16.4–17.6 partial),
and today's 14 rules that do it (quiet text, the hover and press tint, the drag handle) likely
fail there. Agreed 2026-12-16, at no cost as the format is new; today's theme isn't fixed
separately.
This replaces the spec's bare "r g b" tokens (colour.md, themes/README.md) and changes every reader:
the generator, the fixed CSS, the client's colour tools and the validator's colour rule.
References a value makes to tokens and parts are stored as rows, so the database can refuse a
delete in use and answer "where is this part used".

**Cascade layers.** A rule goes in the layer of its highest `sf-` class, counting the styled
element's and, for inside and `:has()`, the other element's; an element and an `sl-` class don't
count, and a rule with no `sf-` class goes in `sf-element` (new for cascade-layers.md, which puts
only element rules there today; no fixed `sl-` CSS sets a look, so nothing visible moves). A state
beats a context, as today: a pinned element that is itself current, selected or hovered shows it.
(A selected row's pinned cell doesn't: the cell paints its own surface over the row's tint; no app
table selects rows.)

**What the editor shows.** Everyone: each class's settings ("Error → line colour: danger ink").
Theme makers too: the parts, the properties made from them, and adding a part.

**Leaves the theme for fixed CSS:** behaviour, not looks: a checkbox sized to the text, a table's
`border-collapse` and `border-spacing`, hiding a row's scrollbar (`::-webkit-scrollbar` stays:
`scrollbar-width` needs Safari 18.2), and the between-children and between-rows selectors (the
theme sets the divider line). Bare `code` inside `pre` goes to the reset. The frame's arrows and an
edge holding a pinned element stay theme rules, now that `:has()` is a shape (first-review 1
moot); each edge's fade is a part, so no rule needs two `:has()` (first-review 2). The family table
under "The plan so far" holds each row's plan, as changed here; where they differ, this section
holds.

**Still open:**

- Rules two steps deep: a one-step form with parts (mapping, below).
- The colour table: mapping the root theme's recipes (tints, text colours) onto formula parts
  and colour operations.
- The maths builder's gaps (first review, 15): divide and grouping (`(1lh - 1em) / 2`) and
  two-value shorthands; the rest is the properties table's.
- First-review findings, re-checked by the third review: 1 moot, 2, 5, 11, 12, 15 and 17
  answered above. Still for mapping: 6 (admin table cells wear no `sf`), 7 (T-083's), 8
  (`button.sf-switch` needs `sf-switch` ranked above `sf`: an order number, the owner's), 9
  (which element list: `span` is on the rule check's, not T-083's), 14 (a disabled swatch gains
  the margin: new behaviour).
- Spec pages the closed list narrows, edited with the code: themes/README.md (bare elements,
  sibling rules such as `h2 + p`), cascade-layers.md (layers above), context-and-states.md (the
  focus exception), colour.md (whole colours).
- Names: all agreed while mapping (below).
- Proving while mapping: every root theme rule fits; the depth padding needs nothing repeated per
  depth; a pinned cell's solid background and a state's tint combine; whole colours draw as today
  in Chrome. Not proved on a real Safari 17 (owner, 2026-12-16; see the mapping's item 7).
- The SQL tables, made from the agreed shapes, last.

## Mapping the root theme (started 2026-12-16)

The root theme's 678 rules (646 Root, 32 Dark) read from the local database, mapped onto "The
design". Claims marked "Chrome" were checked there on 2026-12-16.

**How the design is read here.** A plain setting's value may read parts with an "or else" (a
current box's edge is its fill's edge, else its ink): that's a value. A property is made from parts
(one formula on a list of shapes) where its rules would otherwise repeat one formula: the
background colour, the text colour, the line, the padding, a scroll area's fade and the frame's
arrows. Borders, shadows and the rest stay plain settings.

**Shapes.** Every rule fits one, with these changes:

- `:focus-visible` (9): the 4 focus rings keep the focus flag; the swatch's outline gap becomes
  the line's offset, also written on `sf-swatch` (same result); the 2 fields' ring-alpha rules drop
  the condition; the 2 quiet fields' text rules become `sf-on-focus` (F4).
- Inside (41): a pinned cell's surface, and its edge shadow as an `::after` of that shape. The
  depth-1 table headers need `th.sf` (owner item 4). `pre.sf code` goes to the reset.
- `:has()`: an edge holding a pinned element sets that edge's fade part (10 rules become 4). The
  frame's arrows use `:has(> …)` (a child). The two rules two steps deep become one step: the
  frame sets "arrow shown" by `:has(> .sl-scroll-x.sf-is-overflow-left)` and "pinned" by
  `:has(.sl-pin-left)`, and the arrow's opacity is shown × (1 − pinned). This settles the open
  "two steps deep" item; a pinned element in a nested scroll area hides the arrow, the documented
  limit (T-187).
- Leave the theme: hiding a row's scrollbar (2) for the scroll area's fixed CSS; checkbox sizing
  (2); `border-collapse`, `border-spacing` (2); the between-children (2) and last-row (1)
  selectors; `position: relative` on a box whose `::before`/`::after` is placed against it (3): the
  generator writes it for any decoration placed against its box, so a theme never positions a box.
- Element + classes: `button.sf-switch:is([role="switch"])` (3) becomes `button.sf-switch` (`sf-switch`
  ordered above `sf`, item 3); `span.sf-loudness-3` fits as it is (item 4); bare
  `table`/`td`/`th` (10) become `.sf` and links in running text (2) `a.sf` (T-083);
  `.sf-swatch:enabled` becomes `button.sf-swatch` (item 5).
- `display`, `align-items`, `justify-content` (avatar 3, `a.sf` 1): layout, settled with the
  properties table.

**Parts the root theme declares.** Names agreed with the owner (2026-12-16): the editor shows them
in British English and each part's type beside it; the custom property uses CSS's spelling
(`--sfp-theme-root-fill-alpha`). Colours end in "colour" (but "Colour" itself); yes-or-no parts read
as a statement; the rest are amounts or looks, named for what they are. Parts are a theme's own:
another theme names its own, a child uses its parent's.

| Part (today's name)                                     | Type      | Unset or default                         | Passes down | Set by                                                                                                                |
| ------------------------------------------------------- | --------- | ---------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Surface colour (surface-color)                          | colour    | the page's                               | yes         | depths                                                                                                                |
| Base background colour (new)                            | colour    | none                                     | no          | depths (their surface), floating (the surface), contained (none), fields (light: surface-0, dark: page), pinned cells |
| Fill colour (fill-color)                                | colour    | unset                                    | no          | loud boxes, tinted boxes (the tint), badge, avatar, thumb, scrim                                                      |
| Fill alpha (new)                                        | number    | 1                                        | no          | hover × loud (0.85), pressed × loud (0.7): 14 rules become 2                                                          |
| State fill colour (new)                                 | colour    | unset                                    | no          | current, selected (the tint)                                                                                          |
| Wash colour, Wash amount (new)                          | colour, % | the text colour, 0%                      | no          | hover, pressed, a loudness-2 button, a contained field with focus; dragging (the brand's)                             |
| Fill edge colour (fill-border-color)                    | colour    | unset                                    | no          | tinted and loud boxes                                                                                                 |
| Colour, Ink colour (tint-color, ink-color)              | colour    | unset (readers fall to the brand)        | no          | variants                                                                                                              |
| Text mix (new)                                          | %         | 50%                                      | no          | dark's danger (40%)                                                                                                   |
| Text step (text-step)                                   | %         | 0%                                       | yes         | hover, pressed (25%)                                                                                                  |
| Tint step, Tint at rest (new)                           | %         | 0%, 10%                                  | no          | hover (10%), pressed (20%); loudness-2 × featured (20%)                                                               |
| Tint base colour (new)                                  | colour    | surface-0                                | –           | dark: the page, theme-wide                                                                                            |
| Tint colour, Coloured text colour (new formulas)        | colour    | –                                        | –           | read by fills, current and the variants' text                                                                         |
| Text colour (text-color)                                | colour    | unset                                    | no          | variants (the coloured text), fills (their text), an icon in a colour (its ink)                                       |
| Base text colour (new)                                  | colour    | the colour around it                     | no          | depths and fields (the theme's text), `a.sf` (around), a link in running text (the brand's text)                      |
| Shown text colour (new)                                 | colour    | unset                                    | no          | current, selected, ancestor, a tinted box (around), a drag handle hovered or dragged                                  |
| Text alpha (text-alpha)                                 | number    | 1                                        | no          | quiet, drag handle (alpha-7); variants, hover, a quiet field with focus (1)                                           |
| Line colour, Line alpha, Line style                     | as today  | as today                                 | no          | error, warning, targeted, hovered swatch                                                                              |
| Depth radius, Depth shadow                              | as today  | unset                                    | yes         | depths                                                                                                                |
| Holds text, Only an icon (new)                          | yes/no    | no                                       | no          | what holds text; `sf-icon`, `sf-switch` (P5; replaces "room for letters")                                             |
| Block padding, Inline padding (new)                     | length    | the padding channel, else without a size | no          | `pre.sf`, cells, a counter over a box                                                                                 |
| Padding without a size, Start padding, Arrow room (new) | length    | 0, unset, 0                              | no          | chips, tags, status (2xs); nested (xs); select (md)                                                                   |
| Left edge fades (and right, top, bottom) (new)          | yes/no    | no                                       | no          | overflow classes (yes); an edge holding a pinned element (no)                                                         |
| Left arrow shown, Left pinned (and right) (new)         | yes/no    | no                                       | no          | the frame, by `:has()`                                                                                                |

The spec's parts keep their names: the layout channels, the colour pairs, line width, line gap and
ring alpha (the app reads them), and `--sf-divider` (set on divide classes and `table.sf`).

**Properties made from parts:**

- **Background colour** = the fill at its alpha, else the state fill, else the wash colour mixed into
  the base background colour by the wash amount (`color-mix(in srgb, wash colour amount%, base
background or transparent)`).
  Chrome: mixed into transparent it's the colour at that alpha, and into an opaque surface the
  same as laying it over, so the hover wash and today's stacked gradient draw alike. Only the
  colour longhand, so a select's arrow (its background image) stays the select's.
- **Tint** (a formula part) = the colour (else the brand's) mixed into the tint base by the tint
  rest plus the tint step, in oklab. A tinted box's fill and current's state fill both read it.
- **The colour's text** (a formula part) = today's recipe: the colour mixed into the text colour by
  the colour mix, its chroma doubled, then stepped towards the text colour by the text step.
- **Text colour** = shown text, else text, else base text, else the colour around it, at the text
  alpha. Base text is what a box resets to, text what its colour or fill says, shown text what a
  state or combination shows instead; so a red card's text stays red over its depth (variant
  beats depth as today), and a tinted box shows the text around it.
- **The line**: outline and its offset as today's `drawsLine`; the focus ring stays a plain
  `box-shadow` rule with the focus flag, reading the line's parts.
- **Padding**: with T for "holds text and not only an icon" (1 or 0): block = block padding − T ×
  (½lh − ½em); inline start = start padding, else inline padding + T × side room; inline end =
  inline padding + T × side room + arrow room; side room = min(0.25em, inline padding). Written
  on the controls, chips, tags, status, padded counters, depths, `pre.sf` and cells, so nothing is
  repeated per depth (the plan's open depth padding). `sf-flush` sets the channel to 0; its
  padding rule goes.
- **Fade**: two gradients (left and right, top and bottom), combined by `mask-composite:
intersect` in fixed CSS (Chrome). **Frame arrows**: opacity, above.

**Found in the generator (Chrome):** a formula that reads an unset part has to be declared as its
own custom property on the shapes that read it. Then unset passes through and the "or else"
applies. Written inline, the property turns transparent instead. So "written out at each read"
becomes "declared at each read". The maths builder needs times by a number part. Formula parts
keep every formula two deep.

**New behaviour** (accepted by the owner on 2026-12-16 as described here, without a trial):

1. A hovered depth box keeps its surface under the wash, as a floating one does today (today a
   hovered card shows the page through it).
2. A hovered box with a fill (badge, avatar, thumb) keeps it (today the wash replaces it).
3. A quiet card's text is the theme's text at quiet's alpha. Today it's the colour around it,
   faded, as quiet beats depth by cascade order (Chrome: a quiet card in red text is faded red).
4. A scroll area with content hidden on both axes fades on both (today on one).
5. A select's arrow side gains the side room (at most 0.25em).
6. A bug fixed: a contained select with focus loses its arrow today, as the focus look's
   `background` clears the image (Chrome).

**For the owner, one per message:**

1. **Agreed** (2026-12-16): a theme-wide value, written into "The design" (Parts). Dark sets its
   tint base once.
2. **Agreed** (2026-12-16): a loud link-button had no fill at rest but went dark under the
   pointer. With T-083, `a.sf` is the text link and a link-button wears its own marker, which takes
   `button.sf`'s whole look, the loud fill, text and edge included (new behaviour: loud at rest).
   The hover rule for loud boxes without a fill goes; hover darkens the fill.
3. **Agreed** (2026-12-16): `sf-switch` gets the order number `sf-chip` and `sf-menu-item` have (a
   marker refining its element beats the element's look), so `button.sf-switch` beats `button.sf`
   without the role attribute. Nothing changes on screen. First review 8 settled.
4. **Agreed** (2026-12-16): two lists. T-083's list is the elements that must wear `sf` (a meaning
   of their own: `td`, `th`, `table` included; the admin tables write `sf` on their cells). The
   elements a theme rule may name are that list plus `div` and `span`: `sf` was never barred from
   them, only not required, as nothing calls for styling every one alike. So `span.sf-loudness-3`
   (loud text is bold) stays: a span with a meaning class. Links in running text are `a.sf` (T-083;
   first review 7 settled by the link-button marker). First review 6 and 9 settled.
5. **Agreed** (2026-12-16): `.sf-swatch:enabled` becomes `button.sf-swatch`, so a disabled swatch
   keeps the room the others have and a row keeps its spacing (new behaviour; today it loses 2px a
   side). A swatch only showing a colour (a span) still has none. First review 14 settled.
6. Names, **all agreed** (2026-12-16): the parts' plain names (the parts table); the state class
   `sf-on-focus-within` ("Something inside it has focus", carries `:focus-within`, which a click
   counts as well as the keyboard), worn by the content frame; the divider line is `--sf-divider`; the prefix is `--sfp-` (Sitefreq
   part), then the theme's class and the part's name (T-124 settled by it).
7. **Agreed** (2026-12-16): Safari 17 is about 0.75% of global traffic (caniuse, StatCounter,
   November 2026: Mac 0.51%, iOS 0.24%; Safari 16, already below the floor, 0.50%). The floor stays
   17.4; every alpha is a mix with `transparent` (Values); no real-device trial. Accepted limit:
   the coloured-text recipe's relative colour (its chroma doubled) may fail on Safari 17, where
   coloured text then shows in the text colour around it: readable, and error and warning still
   show by their lines.
8. **Agreed** (2026-12-16): the check flagged 275 pairs (195 with element markers as one kind),
   nearly all noise: the same value, classes that never meet. It becomes a later editor feature
   that rules those out (T-188; not by the combinations known pages use, as anyone may use a theme); until then a documented convention. The
   order numbers agreed stay (error above warning, `sf-switch` above `sf`). Nothing draws
   differently: the stylesheet writes each rule with all its classes, as today.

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

- P2 + P13, **agreed** (2026-12-15): a theme names the one theme it's built on (its parent), or
  none. Two levels for now: a parent can't itself be a child (WordPress has the same limit). It's
  stored as a reference to one theme, not a flag, so deeper chains can come later by dropping
  that limit (a dark editorial built on editorial). A part belongs to the theme that adds it,
  and its generated name includes that theme, so two themes' parts never clash. Only what the
  data gives for free is enforced: a child's editor lists its own, its parent's and the spec's
  parts; a part's type, default and passing down are the parent's; the database refuses to
  delete a part or a parent still in use. The rest are documented conventions, not checks: a
  child's class goes only inside its parent's; placed elsewhere it does less.
- P3, **agreed** (2026-12-15): value types are the W3C design tokens format's (2025.10: colour,
  dimension, number, font family, font weight, duration, easing curve; shadow, gradient, border,
  stroke style, transition, typography), its description field holding the note. Ours, marked as
  ours, where it's too narrow for CSS: units past `px` and `rem` (`em`, `lh`, `%`), "the colour
  around it", unset (F2) and the maths builder; how a theme file writes them is T-179's. Colour
  tokens and parts hold whole colours (`rgb(…)`, hex, `oklch(…)`), not bare "r g b"; a rule adds
  its alpha step with `rgb(from var(…) r g b / alpha)`, at the floor (Safari 17.4). To prove in
  Chrome and Safari before building: alpha classes and tint recipes draw as today. Recipes and
  colour space are the colour table's.
- P5, **agreed, owner not yet confident** (2026-12-15): each meaning gets its own part, so no
  two classes set the same one and specificity never decides. What holds text sets "room for
  letters" (unset: none); only `sf-icon` and `sf-switch` set "only an icon"; the padding is
  drawn as padding plus the room for letters unless only an icon. Except goes; behaviour is as
  today. Shown in Chrome beside the single-part version, which gives an icon button text's side
  room.
- P6, **agreed** (2026-12-15), settled with T-083: `p`, `li` and `blockquote` wear `sf` (the
  editor writes it on every listed element), so "room for letters" is set on `p.sf`, `li.sf`,
  `blockquote.sf` (element + classes); `sf-text-block` keeps covering wrappers. No new class and
  no bare element. Without `sf` (pasted HTML) a depth's even padding applies; T-083's validator
  suggestion flags it. T-083's spec edits include first-review 13 (themes/README.md: a theme
  styles an element wearing `sf`). T-083 lands before or with this part.
- P7, **closed** (2026-12-15): moot since F3 (nothing passes down; the pinned shadow stays the
  inside shape). Nested scroll areas keep today's documented limit; a later fix is T-187.
- P9, **agreed** (2026-12-15), with first-review 10: in a theme's rule, `sl-` classes don't count
  towards its layer, as an element doesn't; it goes in its highest `sf-` class's layer, and a
  rule with no `sf-` class in `sf-element`. A pinned cell's look stays in `sf-context`, so
  current, selected and hover show over it as today. The background is drawn once from parts
  (F1), so "solid underneath" and a state's tint combine: to check while mapping. The content
  frame's focus-within state class goes in `sf-state`, so a quiet or contained frame lights on
  focus (today they don't; no app frame combines them; a check comes with the state class).
  Spec: cascade-layers.md, "A rule naming several classes".

**Next:** the six are settled. Write the design up again in plain terms (below), then map the
root theme's rules onto it.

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
