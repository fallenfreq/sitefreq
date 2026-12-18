---
id: T-190
name: 'Themes stored in the new tables'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-16
completed: 2026-12-18
related: [T-083, T-177, T-178, T-179, T-180, T-185, T-196, T-197, T-198, T-199, T-200]
---

After T-179: it loads the theme files T-179 writes.

## Who it's for and the problem

T-185 settled how a theme is stored ("The tables"), but the database, the stylesheet generator
and the seed still use the old shape: one row per property, with selectors in the pseudo field.

## What it should do

- Two migrations, as one that drops what the running code reads waits for the push that stops
  reading it (`docs/database.md`, "Applying a migration on live"). The first adds T-185's tables
  beside the old ones (done, `…_theme_tables`); the settings table's "exactly one target"
  `CHECK` is final in it (T-185's "Rebuilding `theme_settings`"). The second, after that push,
  drops `theme_tokens`, `class_rules`, `class_rule_classes`, `themes.is_root` and
  `class_vocabulary.pseudo` (done, `…_old_theme_tables_dropped`). Live was re-checked on 2026-12-16 (read only): only the seeded Root,
  Dark and Pink, unchanged since the seed, so nothing needs moving.
- Pink isn't carried over: it goes when the seed loads files, and a proper pastel theme replaces
  it later (owner, 2026-12-16).
- The seed loads the platform's theme files into the new tables; its TypeScript theme data goes.
  Making that load all-or-nothing for any theme is T-180's. It writes values through the one
  function that writes a value and its read rows (T-185's "A stored value").
- The check of what the tables store (T-185's "Limits and checks the app holds": every number has
  its read row, each shape's key matches) runs in the API's tests and in the live migration's
  check step (written, `pnpm themes:check:live`).
- The generator reads the new tables.
- A check proves the stylesheet is today's except for the new behaviours T-185's mapping lists,
  and the screen tests pass.

## Progress (2026-12-17)

Done: the seed loads Root and Dark from their files into the new tables beside today's data (which
stays until the generator reads the new tables); the lists the tables point at; the one value writer
and reader; the shape key; the stored check. Today's stylesheet is saved for the comparison outside
the repo (~/cfp-stack-parked/t190-baseline/). The seed has no version of its own any more: each
theme's is its file's (owner).

The generator, in its plan's order: the value writer, reading the tables whole and the cache's
signature, tokens and the client's token list (shadow tokens whole and by role; the size classes
draw the roles; the test theme's tokens are a theme file), and parts (written and tested, not yet in
the stylesheet: the registrations, the two reset rules and theme-wide values go in with shapes, as
the decoration rule would change today's decorations under the old rules), and shapes, layers and
made properties: the stylesheet now writes the themes' rules from the new tables and no longer reads
the old rules, with the parts' registrations, the two reset rules, the boxes decorations are placed
against and theme-wide values; and the fixed CSS, with the agreed order numbers (`sf-switch` takes
`sf-chip`'s, `sf-is-error` 1 over `sf-is-warning`) and only the spec's parts registered in the
reset. The screen tests pass: the test theme is a theme file built on Root (its rules were still
the old table's); Root's contained rules clear the resting wash too, as the old rule did (2.129.0);
the tests compare colours by value (`inRgb`), as relative colours compute to `color(srgb …)`, and
the hover check waits for the fade, as the wash is now in `background-color`.

The comparison (Chrome; script in ~/cfp-stack-parked/t190-baseline/compare/): the pages the screen
tests visit, three widths, light and dark, at rest and with states forced. What remains is written
differently but draws the same (the scroll fades, the edges' transition lists; checked as pixels),
and new behaviour 5 (a select's arrow room, +0.25em); pinned areas scrolled are the same pixels.
Two found and fixed with the owner: a quiet current button's coloured text was faded, so Root's
text alpha now fades only the plain text (a colour's or a state's text always shows at full;
2.130.0), and the "full" alphas that made unneeded are gone; and the editor's warning paragraphs
wear `sf` (T-083's rule; they had lost the text's trim and side room).

The docs (2026-12-18), each change agreed with the owner, then two reviews. They keep three layers
apart: the spec, Sitefreq's way of using it (a new page, docs/themes.md, kind `app`: the shapes a
rule takes, how a theme's parts are named in the stylesheet), and our root theme. A rule says where
an element is only by other elements' classes, never by its neighbours or place (spec, agreed).
`::placeholder` joined the spec's data (`PSEUDO_ELEMENTS_WITH_A_THEME_LOOK`), which the theme file
and its table read. Shadow tokens are whole shadows on the spec's pages; the token kind is `shadow`.
parts.md is rewritten for Root's file: its part lists are made from root.json by `pnpm docs:lists`
(a `part list`), and 13 claims about the old root theme were corrected. Root is 2.130.1 (a note).
Tickets from it: T-198 (the cascade layers in the design system's data), T-199 (keyboard focus only
through its class; drop the column before the migration goes live if it's taken up), T-200 (the
theme-file guide, and the glossary's Part, Bridge and Glow); T-197 gained the divider's open
questions. Not done here: the root theme's token values table (docs/design-system/themes/root-theme/README.md) is still
made from rootThemeTokens.ts, which step 8 removes; it moves to root.json then (plan item 3).

Step 8 (2026-12-18): the seed's TypeScript theme data (the rules, the token values, Pink) and
every reader and writer of the old shape went (the old rule and token functions, the vocabulary's
pseudo-class column, `rootThemeTokens.ts`); the seed loads Root and Dark from their files and
enables those two. The root theme's token values table is made from root.json and dark.json, each
value as the stylesheet writes it (whole shadows; Inter and Georgia quoted). The stylesheet is
unchanged but for `.theme-pink` leaving four selector lists. The old tables and columns stay in
the schema until the second migration.

Implementation review (2026-12-18; ~/cfp-stack-parked/t190-review/review-2-implementation-2026-12-18.md):
findings one by one with the owner.

1. **Agreed** (2026-12-18): the live order. The new code reads only the new tables, which are
   empty on live until it's seeded, and seeding first deletes the old rows the running code reads,
   so either way the stylesheet fails for a moment. Kept short, with no code for it: the first
   migration (if not applied), the push, `seed:live` as soon as the deploy is live, then
   `themes:check:live` and a fetch of the stylesheet. The edge cache serves the last stylesheet for
   up to 60s meanwhile.
2. **Agreed** (2026-12-18): a rule clearing a spec part (`--sf-divider: null`) loads but can't be
   read back, so the stylesheet fails: the reader keeps its own copy of what each setting may hold.
   Fix: the reader takes each setting's schema from the file format's own (`themeFile.ts`), and a
   test loads a theme with every kind of setting, cleared ones included, and reads it back equal.
3. **Agreed** (2026-12-18): two themes' part names can meet (`theme-root` + `fill-alpha` and
   `theme-root-fill` + `alpha` both `--sfp-theme-root-fill-alpha`), the second silently replacing
   the first. Fix: the class and the part's name joined by `_`, which neither may hold
   (`--sfp-theme-root_fill-alpha`), so names are unique by construction; docs/themes.md's naming
   paragraph follows.
4. **Agreed** (2026-12-18): a shadow token writes only the pieces it has, so the theme around a box
   fills the gaps: a non-inset shadow inside an inset one draws inset, and a stacked one draws the
   outer theme's. Fix: the inset piece always written (cleared when not inset). A stacked size
   token is already T-180's refusal (stacking: T-196), so the comment saying it "draws nothing"
   says that instead.
5. **Agreed** (2026-12-18): a child theme could be enabled without its parent, and the stylesheet
   then fails; the plan meant this refused and it was missed. Fix: `setEnabledThemes` refuses a
   theme whose parent isn't in the list, beside its other checks.
6. **Agreed** (2026-12-18): a token read's role was any word on any token, written as a custom
   property nothing declares. A composite value's pieces are its shape's keys, defined once in the
   file format (the W3C shadow), so the format allows a role only when the shape of that token's
   value has it, and the stylesheet writes each piece from the same shape: its own list goes (it
   lacked `inset`, item 4). A new composite shape needs nothing else. A role of a stacked token
   can't arise, as T-180 refuses one.
7. **Agreed** (2026-12-18): two parts whose defaults read each other overflowed the stack, as the
   "reads itself" guard covered formulas only. Fix: the one guard covers every part written, by
   formula or default, with the same message.
8. **Agreed** (2026-12-18): two untrue comments. The tables' says UUIDv7 (ids are random UUIDs,
   v7 dropped in T-185). The fixed CSS's says a theme's rules on the same elements win, but the
   checkbox size rule outranks a theme's `input.sf` in the same layer. Tried `:where()` to make it
   true; a review (Chrome and WebKit) found it lets a theme sizing fields through `input.sf` stretch
   checkboxes, which T-185 keeps fixed. So the selectors stay and the comment says they outrank a
   theme's plain element rule; "a theme never sets margin" becomes "by the spec only on its own
   decorations", which T-180 checks (the loader doesn't yet).

The review's fixes are in (items 2–8; the stylesheet changes only in the part names' `_` and each
shadow token's `inset` piece written).

Live (2026-12-18): the live order done. Three migrations went first (T-177/T-178's two from
15 Dec had never gone live, and the running code places Root by `is_root`, so its new class
changed nothing): foreign keys clean, counts unchanged, the stylesheet byte for byte as before.
Then the push, `seed:live` (Dark 1.0.0, Root 2.131.0), `themes:check:live` clean, and live's
stylesheet byte for byte the same as the dev server's from the same commit and seed.

The second migration (`…_old_theme_tables_dropped`, 2026-12-18) applied on live: SQLite dropped
the two columns in place (plain, no table rebuilt), the old tables were already empty after the
seed. Foreign keys clean, the new tables' counts unchanged, `themes:check:live` clean, the
stylesheet byte for byte as before.

## The generator's plan (drafted 2026-12-17, for the owner, then a review)

How T-185's design becomes CSS. Each item says what the stylesheet writes, with Root's case.
Everything not named here stays as today: the sections and their order, `@scope` per theme, node
views and the band copies (`forBlocks`), the classes made from tokens, the fixed CSS.

**What it reads.** The enabled themes read whole (T-185's "Read whole": 9 selects in one batch),
each value put back into the file's form by the one reader (`fromStoredValue`), so the generator
knows only the file's form. The cache's signature counts the new tables' rows beside the themes'
latest change. The client's token list (`listEnabledTokens`, read by its colour, font and layout
pickers) moves to the new tables in the same change, each value written by the same writer and its
type taken from the design system's token list (the colour picker keeps only colours), as the second
migration drops `theme_tokens`.

**Values.** One writer turns a file's value into CSS text: a number as it is; a number with a unit
joined (`8px`); a colour by its space's own function (`rgb()` for sRGB, its components times 255,
alpha left out at 1; `oklch()` and the like for theirs; `color()` for the rest); a keyword as it
is; text as a CSS string, its `\` and `"` escaped and control characters written as
escapes (CSS Syntax's "serialize a string"), so a theme's text can't close the string and write CSS
of its own; a comma joined to what it follows, the other separators spaced; a function by its name
and its arguments; brackets for a group. Reads and "first that's set" are below.

- **A token read** is `var(--sf-…)`. Colour tokens stay bare "r g b" here (agreed), so a token
  holding a colour is written `R G B`, and a read of one, where a colour goes, `rgb(var(--sf-…))`,
  except as a colour token's own whole value, which stays bare
  (`--sf-border_color: var(--sf-fg_primary)`, as today: Root and Dark have nine such); the
  generator refuses a colour token that isn't sRGB at full alpha, which whole colours (a ticket of their own) lift.
- **A shadow token** is written whole, colour included (`--sf-shadow-md`), and each of its roles as
  the token's name then the role (`--sf-shadow-md-color`, `--sf-shadow-md-offsetX`…); a read naming
  a role reads that one. `inset` is a role like the others; a role read of a token that is a list of
  shadows is refused. The shadow size class draws the roles, its colour as "first that's set": the
  shadow colour pair property, else the token's own colour (T-185, fourth review's item 4). Nothing
  changes on screen.
- **A spec part read** is `var(--sf-…)`, with no default: the value says its own "or else".

**Parts.**

- **Name and registration.** `--sfp-`, the owning theme's class, the part's name (agreed). Every
  part of an enabled theme is registered once, outside layers and scopes:
  `@property --sfp-theme-root-fill-alpha { syntax: '*'; inherits: false; }`, `inherits` being
  whether it passes down. Registering is what stops a part that doesn't pass down reaching the boxes inside, and its
  starting value is "unset".
- **A read** is `var(--sfp-…, <default>)`, the default being the declaring theme's own setting for
  the whole theme, written in full at each read so a default reading other parts uses the reading
  element's (Root's block padding: its size's, else its own). A part with no default is a bare
  `var()`.
- **A theme-wide value** (Dark's tint base) is written where its theme starts, beside its tokens, as
  its own custom property that passes down: the part's name then `--theme-wide`. Each read of that
  part then reads it before the default:
  `var(--sfp-…-tint-base-color, var(--sfp-…-tint-base-color--theme-wide, <default>))`. As with tokens, the main theme unsets those
  only other themes set, so its class starts afresh. A double hyphen marks a name the stylesheet
  makes, which no part's name can hold.
- **A rule setting a part** writes it on its shape; `null` writes `initial` (unset).
- **Formula parts** are declared on each shape whose values read them, directly or through another
  formula or a default, so a formula is worked out on the element reading it, and an unset part it
  reads leaves it unset (T-185's Chrome finding). Root's three (tint, coloured text, shows text).
- **"First that's set"** is a chain of `var()` fallbacks: `var(--a, var(--b, transparent))`. An item
  that isn't a read (Root's two: the fill and the text at their alpha) is declared on the same shape
  as a step of its own, registered like a part, and read in the chain, so it counts as unset when
  anything it reads is unset, as a formula part does. Named by its setting's theme, what the value
  sets and its place: `--sfp-theme-root--background-color-1` for a property or a spec part,
  `--sfp-theme-root-fill-color--1` for a part, `--sfp-theme-root-fill-color--default-1` in a
  part's default (finding 14). The number counts the value's steps in the order they appear in it,
  from 1; the last choice in a list never needs one, as nothing comes after it.
- **Passed-down parts start afresh where each theme starts**: one rule in the `reset` layer sets
  every enabled theme's passed-down parts to `initial` on each theme's class, so a card's surface
  doesn't pass into a theme inside it. In `reset`, so a rule on that same element still sets them.
- **A decoration takes its box's parts**: one rule in `reset` sets every part that doesn't pass
  down, the spec's included (`--sf-padding`, the shadow colour), to `inherit` on `::before`,
  `::after` and `::placeholder`. In `reset`, so a rule setting a part on a decoration wins. Why not
  on each decoration's shape: a rule there in a higher layer would beat another decoration rule that
  sets the part.

**Shapes.**

- **The selector**: the element, the styled element's classes (by kind, then name, as today), their
  states' pseudo-classes (the other element's state classes carry theirs too), `:focus-visible` for
  the focus flag, the relation (inside: the other element's classes, a space, then all that; a
  child: `:has(> …)`; within: `:has(…)`), then the decoration (`::before`). Written through
  `forBlocks` as today.
- **Layer**: the layer of the highest class over both elements' classes, `sl-` classes not counting;
  a shape with none left goes in `sf-element` (T-185's "Cascade layers"). **Order** within a layer:
  the highest order number over the same classes, then the written selector, as today.
- **What a shape's block holds**: its plain settings (properties, spec parts, parts), each made
  property it joins with that property's formula, and the formula parts and steps those values need.
- **A decoration placed against its box** (one setting `position: absolute`): the box gets
  `position: relative`, written on the shape without its decoration, in `reset`, so any other
  positioning wins (a pinned element's `sticky`, a component's own), and inside the theme's
  `@scope`, so it applies only where that theme does. Root: 11 such decorations; today 5 rules set
  it by hand.

**The fixed CSS, in the same change.** The rules T-185 moved out of the theme ("Leaves the theme
for fixed CSS", Properties item 1, the Fade), or they'd vanish:

- the line under every table row but the table's last, the header row included (the admin tables
  write `<thead>` and `<tbody>`, so "every row but its group's last" would lose the header's), and
  between children, both reading `--sf-divider` (Root sets it on `table.sf` and the divide
  classes); between children stays in `sf-bundle`, scoped, with its copies per width band
  (`forBlocks`), as today's theme rule is, so a hidden first or last block leaves no line;
- the reset's own `table` rule becomes `border-collapse: separate; border-spacing: 0` (today the
  theme's beats the reset's `collapse`);
- `mask-composite: intersect` where the made `mask-image` is written, combining a scroll area's two
  fades (without it the edges draw solid: tried in Chrome and WebKit);
- the overlay badge's margin (−0.125rem), the overlay counter's (0 −0.5rem) and the swatch's room
  for its ring (`button.sf-swatch`);
- checkbox and radio sizing; hiding a row's scrollbar; `pre.sf code` in the reset.

The reset's registrations of Root's old `--sfx-` parts go, keeping only the spec's (the line width
and gap, the ring alpha, the channels, the shadow pair properties). The agreed order numbers are
given in the vocabulary: `sf-switch` takes `sf-chip`'s, and `sf-is-error` ranks above
`sf-is-warning` (T-185, owner item 3 and Parts).

**Proof** (agreed: computed styles). A one-off script outside the repo, beside the saved stylesheet:
Playwright loads every page the screen tests visit, at their widths, light and dark, once with the
saved stylesheet and once with the new; for each element and its `::before`, `::after` and
`::placeholder`, every property's computed value but custom properties; then again with each state
class's pseudo-class forced on the elements wearing it, `:focus-visible` on every focusable element,
and `:hover` with `:focus-visible` on those wearing `sf-on-hover` (Chrome's DevTools protocol), so
the focus rings are drawn. Colours are compared as numbers (sRGB and alpha, a small tolerance),
shadows and gradients by their parsed colours and lengths, as the new values often write the same
colour in another form (`color(srgb 0 0 0 / 0.12)` for `rgba(0, 0, 0, 0.12)`); a group still
differing only in form, such as the hover wash moving from a gradient to a mix, is compared as
pixels. Differences are grouped by property and the element's classes, and each group is matched to
one of T-185's ten new behaviours, or error over warning (agreed in T-185's Parts), or reported.
Checked by eye too: a pinned cell's stacking, as an edge holding one now has an opaque mask, not
none (a mask makes a stacking context). Firefox isn't tried (`::placeholder` taking custom
properties there is unproven). Pink's look goes in step 8, so elements in `theme-pink` are left out.
Then the screen tests.

**Docs and spec, with the code:** the spec pages T-185 lists ("Still open": cascade-layers.md's
layers, context-and-states.md's focus exception, docs/design-system/themes/README.md's closed list,
corners-lines-shadows.md and the themes guide's whole shadow tokens; not colour.md, which waits for
whole colours), and docs/design-system/themes/root-theme/parts.md, whose `--sfx-` parts the switch
makes untrue.

**Order of work**, each file tried before the next: the value writer (a test writes every Root and
Dark value); reading the tables and the signature; tokens and the client's list; parts; shapes,
layers and made properties; the fixed CSS; the comparison, its groups to the owner; the docs; a
review agent. Then step 8, by an agent: today's seed data and Pink out; the second migration after
that push.

**For the owner:**

1. **Agreed** (2026-12-17; in T-185's limits): a theme-wide value reads only tokens. Written where
   its theme starts, a part it read would be that element's, not the reading box's, the reason
   T-185 already refuses one on a formula part. Checked at install (T-180).
2. **Agreed** (2026-12-17): the generated names, `--theme-wide` and the steps' (above). A step's
   double hyphen sits after the class for a property or spec part and after the name for a part, as
   Root has both a part `color` and a made `color`.
3. **Agreed** (2026-12-17): parts.md's tables made from root.json (each part's label, type,
   default, whether it passes down, note) by `pnpm docs:lists`, so they can't drift from the theme;
   the root theme's token values listed there move from rootThemeTokens.ts to root.json too, as step
   8 removes it. The stylesheet reads the database, where installed and edited themes live; the docs
   read the file, the root theme as released, which the database is loaded from (owner asked).

**Review of the plan** (2026-12-17;
~/cfp-stack-parked/t190-review/review-1-generator-plan-2026-12-17.md, with its browser trials): the
plan's CSS behaves as claimed in Chrome and WebKit (Firefox not tried). Findings, one by one with
the owner:

1. **Agreed** (2026-12-17): the switch needs T-083's markup first. root.json draws T-083's markup,
   which pages don't wear yet: menu rows that are links wear `a.sf` (`SfMenuItem.vue`), now the
   text link's look, and nothing wears the link-button marker; tables and their cells, and links in
   running text, wear no `sf`; nothing wears `sf-on-focus-within`. So T-083 is done whole, as its
   own ticket, before the switch; T-190 waits at its plan once the review's fixes are written in.
2. Findings 2 to 13, 15 and 17 are written into the plan above, as each follows a decision already
   made (T-185's, the plan's) or fixes the plan's own mistake: the scroll fade's `mask-composite`,
   the three margins, `border-collapse`, the table and divider lines, colour tokens reading tokens
   written bare, text escaped, the comparison's colours as numbers and its forced focus, the
   client's token types, the order numbers, the old `--sfx-` registrations, decorations taking spec
   parts, the related element's states, the shadow roles, the scoped `position`, step 8.
3. **Agreed** (2026-12-17): a box of another theme inside a card reads its own theme's surface, not
   the card's (finding 16): T-185's new behaviour 10, which the comparison expects.
4. **Agreed** (2026-12-17): a step in a part's default is named `--default-1`, as it and a step in a
   rule's value for that part could otherwise share a name on one element (finding 14).
