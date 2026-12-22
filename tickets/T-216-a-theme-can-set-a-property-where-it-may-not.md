---
id: T-216
name: "A theme's property settings aren't checked against what's known about each property"
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-22
completed: 2026-12-22
related: [T-179, T-180, T-185, T-190, T-206, T-214, T-222]
---

## Who it's for and the problem

Theme authors and site owners. A theme rule sets properties, plainly or made from its parts, and
three things known about each property are never checked against it:

- **Where it may be set** (its place: any rule, a box's own content, or only a theme's own
  `::before`/`::after`; T-185's Properties). The design system holds each property's place, and
  nothing reads it: the loader accepts any property anywhere (T-190's review, item 8).
- **Its pair**: a property is made from parts or set plainly, never both, a side's logical and
  physical names counting as one (T-185's Parts). Nothing checks it, so both are written and the
  cascade picks one.
- **Which values fit it**, by CSS's own definitions, and for a part, its type (T-179's "types
  that match"). The grammar is gathered and nothing matches a value against it, so a browser drops
  what it can't read, silently.

And the release record (T-206) keeps names, grammar and token defaults, not places, so moving a
property to a stricter place wouldn't raise the last change to what themes can use.

Merged from four tickets on 2026-12-22 (owner): one check over each property a theme sets,
reading one set of facts about the property.

## What it should do

Part 1 of T-180, as the plan below says.

## Plan (draft 3, 2026-12-22)

Each part is marked **agreed** (with where) or **proposed** (Claude's). Review 1
(`~/cfp-stack-parked/t216-review/review-1-plan-2026-12-22.md`) rewrote parts 2 to 4 of draft 1; review 2 (`~/cfp-stack-parked/t216-review/review-2-plan-2026-12-22.md`) is folded into draft 3.

**Where it runs.** In the build's pass, where each rule's settings and the made properties it joins
are read, and where part defaults, formulas, theme-wide values and made properties' formulas are
read (`stylesheetBuilder.ts`). Each finding is a warning on that piece, kept (agreed: T-206's rule,
as Sitefreq can still write it; the owner, 2026-12-22). An install refuses a file made on the
current rules with any finding and shows an older file's findings for the admin to confirm
(agreed: T-206, 2026-12-20); that's T-180's Part 3.

**1. Where a property may be set** (agreed: T-185's Properties; T-180's list). Each property's
place is the design system's (`PROPERTY_FAMILIES`). A rule setting a property plainly, or joining
a made property, outside its place is a finding:

- a placing property (place: decorations) on a rule whose decoration isn't `::before` or
  `::after` (`::placeholder` is a decoration in the data, but not the theme's own box);
- an own-content property on a rule with no decoration whose box may hold blocks.

Whether a rule's box holds blocks (agreed: T-185's "Values" 3, "a rule whose classes or element
say its box holds no blocks"): from its element and its styled classes only, never the classes a
relation names; a marker says it (`holdsBlocks`, `asItsElement` deferring to the element); an
element, by a list in the shared package; any "no" wins; no answer means it may hold blocks.

- The elements' list is made by a command (agreed: T-185), in `client`, the one package that can
  load the editor's node types, writing the list into `shared`. Each node type's answer is
  ProseMirror's own, read as the page check reads it (`readPage.ts`: holds blocks unless a leaf or
  inline content), given to the element that holds its content; an element made by several node
  types holds blocks if any of them does. Every other element gets HTML's answer from
  html-validate's element data (`permittedContent`), a dev dependency of `client` (owner,
  2026-12-22: HTML's content model was agreed as the source in T-185, and this is its data): no
  blocks only when HTML allows it nothing or only phrasing content; anything else, transparent
  elements (`a`) included, may hold blocks. That's the safe reading, and what makes part 4's "an
  element can't come to hold blocks" true. Root needs one element's answer, `hr` (void: no).
  Tests: the list is up to date, and every element of the release has exactly one answer.
- The validator's box rules stay the page check's: for themes this check is the one mechanism
  (proposed; review 4 of T-180, item 10).

**2. Never both** (agreed: T-185's Parts: "made from parts or set plainly, never both: checked per
longhand (a side's logical and physical names as one), per target … and across a theme and its
children").

- **Which names count as one** (proposed, a judgement call): CSS has no fixed pairs, as which
  physical side a logical name means depends on the writing mode. So two longhands count as one
  when they're the same, or in the same logical property group with one logical and one
  physical; two physical sides, or two logical ones, never clash. The groups are W3C's own data of
  the specs (`@webref/css`'s `logicalPropertyGroup`), a dev dependency (owner, 2026-12-22: the
  spec's groups were agreed as the source in T-180, and this is their data). Logical is told by
  the name (`block`, `inline`, `start`, `end`), as webref says only the group and the logical
  borders, corners, insets and sizes are defined outside CSS Logical; a test checks the naming
  against webref: each group splits into equal logical and physical halves, and every property
  themes can set is in webref.
- The groups are a file made by a design-system command, committed, with a test that it's up to
  date: webref's data is 834 KB, too big to load in the admin.
- An accepted limit: the rule also flags a pair that never meets in horizontal text (a made
  `padding-inline-start` with a plain `padding-top`); the way round it is a docs example, setting
  both sides the same way. Root makes only `padding-*-start/end` and sets no padding plainly, so
  the rule doesn't flag it (checked by reviews 1 and 2).
- **Target**: the rule's decoration (none, `::before`, `::after`, `::placeholder`). Which elements
  two rules meet on can't be known from shapes.
- **Across a theme and its children**: a theme and its parent, both on; two children of one parent
  don't meet.
- **Whose finding**: the child's piece, plain or made; within one theme, the plain setting. A
  child's conflict never warns on its parent, so Root builds clean whatever its children do.
- Within one rule, setting a property plainly and joining its formula stays the existing clash
  (`declare`); this check covers the rest, a group's logical and physical names in one rule
  included, which `declare` doesn't see.

**3. Values** (agreed: T-180's list, from T-206: css-tree against the property's grammar, each
read replaced by a sample of its type, each distinct property and value once a build; T-179's
"types that match"). css-tree refuses any value holding `var()` (checked), so samples are needed.

- **One writer** (proposed; review 4 of T-180, item 1): the sample is written by the build's own
  writer, `cssOfThemeValue`, through its read hooks (`ReadWriters`), which exist so a caller says
  what a read becomes. The sampling hooks write each read as a sample of its type; a colour token
  read where a colour goes as a `<color>` sample; "first that's set" once for each choice. Nothing
  is parsed back. Matched against the property for a property's value, against the part's type
  for a part's value. "Once a build" is keyed on the syntax matched and the sampled text.
- **What each read's type is** (owner, 2026-12-22: worked out where the code knows it, the rest
  from the spec's own words): a theme's own part or its parent's, its declared type; a token, by
  its kind, and a composite token's role by a table of the shadow's five pieces, keyed by
  `COMPOSITE_PARTS` so it holds both ways (the shape gives every piece the same schema); a spec
  part, beside `SPEC_PARTS`: the room channels from the spacing range (lengths), the shadow colour
  from what its class sets (a colour), the alpha pair properties from the alpha range (numbers),
  all worked out in code; the four the spec describes only in words typed from them: line width
  and line gap `<length>`, ring alpha `<number [0,1]>`, the divider `<'border'>` ("a line as
  `border` writes it"). A test: every spec part has exactly one type, both ways.
- **Samples** (proposed): a table for the types CSS defines in words (`<length>` `0px`,
  `<percentage>` `0%`, `<color>`, `<integer>` and `<number>` `1`, which fits `[0,1]`, font weights
  and `[0,∞]`, measured), each checked against its own type by css-tree in a test; other types
  from their syntax (no library makes values from a syntax, so this is ours), one sample for each
  top-level alternative, and two items for a list type (`#`, `+`), tested on every type a part
  may declare: each sample made matches its own type. Several reads in one value each take their
  own type's sample; with "first that's set", each choice is matched in turn.
- A type naming a property (`<'font-family'>`) means one item of a list property, as CSS defines
  it (CSS Values 4, "Property value ranges"; css-tree follows it on purpose): a part taking a list
  is typed `<'font-family'>#`. Not a bug, checked 2026-12-22.
- **A token's own value** is checked against its kind's type, each shadow piece against its own
  (agreed: T-179's "types that match"; the owner, 2026-12-22): a size token set to `bold` is a
  finding, as the browser drops every font size reading it. The kinds' types are a table in the
  design system beside the kinds, keyed so it holds both ways; a text token is matched as
  `font-family`. Root's and Dark's token values all fit (measured by review 2).
- Measured in the browser on Root, as every rebuild after an update runs it (agreed: T-180).

**4. The release record keeps each property's place** (owner, 2026-12-22). T-206's record keeps
names, grammar and token defaults; it also keeps each property's place, compared as the names
are. Why: moving a property to a stricter place (`transform` from any rule to only a theme's own
`::before`/`::after`, were moving a box by transform ruled to be placing it) takes something away
from every theme that sets it elsewhere, and no name changes to show it. A stricter place raises
the last change; a looser one is at least a minor of the platform and the spec.

- Nothing else is recorded (owner, 2026-12-22): a marker can't come to hold blocks, as a name's
  meaning never changes (T-206); an element can't, as the editor is stricter than HTML and HTML's
  answers don't change; a property joins a group only when it becomes one themes can set, which
  the names already show; the spec parts' types change only with the spec's own text.
- Today's record has no places. This ticket's release reads it as having none, only while that
  release runs (a stricter place there: everything), so it raises the last change (a major of the
  platform and the spec, T-206's rule); the record's schema then needs places, and no reader of an
  old record stays. Root's and Dark's `engines` rise by hand in the same change, with a test that
  the platform's own files state at least the last change. The comments on the release command
  and the version say a stricter place raises the last change.
- An accepted limit, no code: a change in how a check judges with no place changing (a fix to the
  samples, the naming rule or the holds-blocks reading, or css-tree matching differently with the
  same grammar text) isn't found by the command. Part of it shows anyway: the platform's themes are
  checked again on every css-tree upgrade, and the made lists show changes in the diff.
- An accepted limit: the divider's `<'border'>` isn't in the recorded grammar.

**Root and Dark** build with no warnings; a check they trip is a fault in them, fixed in their
files (agreed: T-180).

**Steps.** Each with its tests: (1) the elements' list and its command; the place check. (2) The
groups; never both. (3) The spec parts' types and the token types; samples, tried on Root; the
value check. (4) The places in the release record and command; Root's and Dark's `engines`.

## Progress

- Step 1 built, 2026-12-22 (uncommitted): `pnpm elements:blocks` writes the elements' list into
  `shared`, covering every element a rule may name (the design system's one list of them, which the release's names use too); the build's
  pass warns of a property out of its place, kept. Settled while building: a leaf block (`hr`, `img`) answers for its own element (no); a block written as
  several elements counts each its `parseDOM` reads (the editor's h1–h3; h4–h6 take HTML's no);
  the theme's own decorations (`::before`, `::after`) are the design system's, beside the places.
  Root and Dark build with no warnings.
- Step 2 built, 2026-12-22 (uncommitted): `pnpm properties:longhands` writes each theme property's
  longhands and the logical groups they're in into the design system, from webref; the build's pass
  warns of a property made from parts and set plainly, kept. Settled while building: a shorthand
  (webref calls 11 theme properties one, `overflow` and `white-space` among them) or a legacy name
  (`word-wrap`) counts as the longhands it sets; the halves test runs on each group whole, as
  `background-position`'s logical half isn't a theme property. Root and Dark build with no warnings.
- Step 3 built, 2026-12-22 (uncommitted): every value checked against what it's set for, each read
  a sample of its type, kept with a warning; Root and Dark fit (283 distinct matches). The kinds',
  composite parts' and spec parts' types are in the design system (`COMPOSITE_PARTS` moved there
  with them). Settled while building: decisions varied one at a time; a value holding a name this
  release hasn't isn't judged (one fault, one warning). Timed in Node on battery: about 8 ms added
  to a first build, 2.7 ms to later ones; the browser measurement waits (owner, 2026-12-22: not now).
- Step 4 built, 2026-12-22 (uncommitted): the release record keeps each property's place; a stricter
  place raises the last change, a looser one is at least a minor. This ticket's release was made
  with `pnpm release major`, the old record read for that one run as from before the place check
  (every property anywhere), so no reader of old records stays: Sitefreq 2.0.0, the spec 2.0.0,
  the last change 2.0.0. Root's and Dark's `engines` raised to `>=2.0.0` by hand, with a test.
- Accepted limits, no code (code review 3, 2026-12-22):
    - The divider is sampled only as a width (`<'border'>`'s first term), so a divider read into
      `border-top-width` isn't caught.
    - A shadow token's sample fits `text-shadow`, so a spread there isn't caught.
    - webref's draft shorthands count (`text-align` sets `text-align-last`), as the agreed source says.
    - The never-both check counts every rule's settings, a rule later left out included.
- Code review 3's fixes, 2026-12-22 (uncommitted). Settled: a sample is never empty, as a value
  never is (`<length>?` samples as `0px`); a warning names the reading that doesn't fit, by
  its choices ("when …"), and never claims a value fits no way (review of T-214, item 1: that
  would need every combination tried). Accepted limits (same review): never-both looks one theme
  up, as a grandchild is already warned of; two formulas in one theme for one side
  (`padding-left` and `padding-inline-start`) meet no agreed rule.
