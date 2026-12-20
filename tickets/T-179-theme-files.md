---
id: T-179
name: 'Theme files'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-15
completed:
related: [T-081, T-083, T-116, T-159, T-160, T-177, T-180, T-182, T-185, T-190, T-192, T-206]
---

The files take T-185's theme data shape, not today's. The format below and the plan's are to be
redone from it, and the plan's per-token `kind` dropped (the spec already gives each token's
kind). The files come before the new tables (T-190), so the root theme is written once, in the
new shape, as its file (owner, 2026-12-16).

## Who it's for and the problem

The platform's themes are TypeScript data inside the reset seed, so they can only reach a site by
wiping its design. A theme should be a file that can be installed, shipped with a release or
handed to a site.

## What it should do

From T-206: the format gains `engines: { "sitefreq": ">=X.Y.Z" }`, the lowest platform version
the theme needs (only that form, on every file), and drops `format`.

- One JSON file per theme in the platform's `themes/` folder: Root and Dark, keeping their IDs.
  Pink isn't written as a file: it was a few one-off token changes, and a proper pastel theme
  replaces it as Somefreq's own theme file (owner, 2026-12-16, T-192). The format is T-159's "Bundled theme file" (id,
  name, class, version, tokens, rules; no root flag, order or database ids), checked by a schema.
  Rules may be listed in any order: the stylesheet's order doesn't come from it (T-185's fourth review, owner item 5).
- The format ("The format", below) is checked by a JSON Schema. The owner signs it off before
  Root and Dark are written in it.
- Built in this order, one file at a time (owner, 2026-12-16): the property list from the
  browsers' data, filtered by what the spec fixes (each property's verdict to the owner as a
  measured table first); the schema; the published JSON Schema made from it, with a check that
  it's current.
  The published JSON Schema is done (2026-12-16): `api/themes/theme.schema.json`, made by
  `pnpm themes:schema` and checked current by the API's tests. JSON Schema says each of the
  schema's checks it can, from the same code, so an editor flags what the schema refuses; the
  tests run a file breaking each one through both. Not said there: a part's type and a colour
  function given only numbers (checked in code only). Root and Dark name it by a relative `$schema`
  until T-160 gives it a public address. Parked (owner, 2026-12-16): VS Code says "Matches a
  schema that is not allowed" for a part with a default and a formula and a rule with two of
  `inside`, `hasChild` and `has`, and "Missing property" for a rule that sets nothing; VS Code's
  `errorMessage` keyword would give each the install's message.
- Root and Dark are written from T-185's mapping, checked by the schema. Loading them, replacing
  the seed's theme data, and the check that their stylesheet is today's except for T-185's new
  behaviours are T-190's.
  Written 2026-12-16 (`api/themes/root.json`, `dark.json`), both passing the schema and the
  published JSON Schema: Root 204 rules (today 295 selectors), Dark 5 (today 32) and its tint
  base as one theme-wide value. Reading of the mapping agreed with the owner first: shorthands
  as their longhands (physical sides as the shorthand sets them, logical where today's rule names
  a logical side); washes keep reading the alpha steps (`calc(step × 100%)`; T-081 turns Root's
  plain numbers into steps later); "at its alpha" as "the faded colour, else the colour"; each box
  keeps today's padding amounts; the arrows' opacity a plain setting on each arrow; the depth's
  text padding was the depth box itself being text, so paragraphs, list items, quotes and text
  blocks only say "holds text"; a link drawn as a button wears `sf-button` (owner, 2026-12-16;
  `sf-on-focus-within` added too); today's code comments that give a reason are notes. The
  fourth review's "fields surface-0 in both themes" was a miscount: Dark's fields are its page,
  as today. Which links wear `sf-button` (menu rows too, or they get the text link's underline)
  is T-083's page work.
- A theme's ID means one exact release of it: once released (from the first release others can
  install, T-160), a change ships as a new file with a new ID and the same class (T-177); until
  then Root and Dark change under their IDs as today. The check that refuses a changed released
  theme comes with T-160.

## The format (signed off by the owner 2026-12-16; first review's patches settled the same day)

The file is T-185's tables written out with names instead of database ids: what a row holds, a
key in the file holds. Like WordPress's `theme.json` and Shopify's settings files, it's our own
format, with the W3C design tokens format's types and value objects (T-185's design, under Values). The first
review (~/cfp-stack-parked/t179-review/review-1-format-2026-12-16.md) found nothing foundational;
its patches are written in below.

**Not a W3C tokens file.** A token's value can be a formula: a shadow token's colour reads the
shadow colour and strength tokens (T-185, fourth review, owner item 4), and the W3C format has no
formulas. Writing tokens in its form would give the same value two written forms in one file,
so the whole file uses one. A W3C tokens export, for Figma or Style Dictionary, can come later.

**The theme:**

| Key              | Holds                                                                                                                                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$schema`        | Optional: the published schema's address, so code editors check and complete a file (as WordPress's `theme.json` does); never stored                                                                                                                                                         |
| `format`         | The file format's version, `1`, so a later reader knows how to read an old file                                                                                                                                                                                                              |
| `id`             | The theme's UUID: one exact release of it (T-177)                                                                                                                                                                                                                                            |
| `name`           | Its name                                                                                                                                                                                                                                                                                     |
| `class`          | Its class; required when it has `parts`, as their custom properties are named by it                                                                                                                                                                                                          |
| `version`        | Its version; required                                                                                                                                                                                                                                                                        |
| `parent`         | The id of the theme it's built on; left out for a main theme. An id, not a class, as a child reads its parent's parts by name and names can change between releases                                                                                                                          |
| `note`           | Why the theme is as it is                                                                                                                                                                                                                                                                    |
| `tokens`         | The spec's tokens it gives values, each a setting, by its whole custom property (`--sf-primary-5`); the spec gives each one's type                                                                                                                                                           |
| `parts`          | Its own parts, by name (lower case and hyphens, never starting `--`): `label`, `type`, `passesDown` (only when true), `default` or `formula` (a value, never `null`; neither is no default, `formula` is a worked-out part), `note`. The part's note is its default's or formula's only note |
| `parentParts`    | Values it gives its parent's parts for the whole theme (T-185's design, under Parts); needs `parent`                                                                                                                                                                                         |
| `madeProperties` | The properties it makes from parts, by name: each a setting holding the formula                                                                                                                                                                                                              |
| `rules`          | Its rules, in any order                                                                                                                                                                                                                                                                      |

**A rule** holds its shape: `classes` (one or more), `element`, `decoration` (`before`, `after`
or `placeholder`), `keyboardFocus` (only when true), and at most one of `inside`, `hasChild` and
`has` (the other element's classes, one or more). Then what it sets, each a map of settings by
name: `parts` (its theme's own), `parentParts`, `specParts` (by whole custom property, as
`--sfx-ring-alpha`) and `properties`; `makes`, the made properties written on it (its own
theme's or its parent's); and `note`. A rule sets or makes at least one thing. Two rules with the
same shape are refused at install, with a message saying to put their settings in one.

**A setting** is `{ "value": …, "note": … }`, the note optional. A part's `default` and `formula`
are plain values, as the part's note gives their reason (T-185's tables).

**A value** (changed 2026-12-16: T-185's design, under Values). A value is CSS's own, written as
a tree, so a theme can say anything CSS can about a look within what the spec fixes, and no list
is typed by hand. What stands from the signed-off forms:

| Piece              | Written                                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Number             | `0.85`; a yes-or-no value is `1` or `0`                                                                                                                                             |
| Number with a unit | `{ "value": 0.25, "unit": "em" }`: the W3C format's dimension, with any CSS unit from the browsers' data but container query units. A length or a time always has its unit, `0` too |
| Colour             | `{ "colorSpace": "srgb", "components": [1, 0.8, 0.9], "alpha": 1 }`, the W3C format's, `alpha` always written and no `hex`; a component `"none"`                                    |
| Text               | `{ "text": "…" }`                                                                                                                                                                   |
| Unset              | `null`, only as the whole value of a rule's part setting (clearing a part)                                                                                                          |
| Reads a token      | `{ "token": "--sf-shadow-md", "role": "color" }`, the role only for a composite token                                                                                               |
| Reads a part       | `{ "part": "fill-alpha" }`, `{ "parentPart": "…" }`, `{ "specPart": "--sf-divider" }`: whose part it is by the key, never by its spelling                                           |
| First that's set   | `{ "firstSet": [ … ] }`, two or more                                                                                                                                                |

**The rest, agreed with the schema (2026-12-16).** CSS's own value tree as css-tree reads it:
one piece, or a run of pieces in order, with CSS's separators (`,`, `/`, `+`, `-`, `*`) as pieces
of the run, never nesting by meaning, which would work out CSS's grammar again. Each piece is
one of css-tree's, in the format's forms, not its own nodes (their numbers are text and their
colours hex). A keyword is a plain string in lower case; a function is `{ "function": "calc",
"args": [ … ] }`; brackets in maths are `{ "group": [ … ] }`. A colour made only of numbers is
always the colour object: a colour's name and a colour function of numbers are refused anywhere
in the file, while `transparent`, `currentcolor` and system colours stay keywords. A font's name
is text. Keywords are suggestions, not a closed list: some properties take names of their own
(`disc` in `list-style-type` is a counter style's name, not a keyword); whether a word fits is
the install's grammar check, and the theme editor offers each property its own words.

A part's `type` is written in CSS's value definition syntax, the notation the specs write every
property's grammar in (`<color>`, `<length>`, `<shadow>#`; a yes-or-no part `<integer [0,1]>`),
naming only types and properties CSS has: no type of ours, and the editor picks a part's input
from it. It guarantees with the install's checks that a part's every value fits its type and
every place reading it takes any value of that type, so a wrong-typed value can't drop a
property to its default.

**Whose rules.** The spec's: where a theme may set each property, no container query units,
standard CSS and longhands only (a shorthand resets what another rule on the element set). The
format's, as Sitefreq stores a theme: one spelling, no `url()` or `var()`, the colour object and
lower-case keywords; so its lists of units, functions and keywords live with the schema in the
API, made from css-tree's data and narrowed by the spec's, not in the design system.

**One form throughout.** Every object refuses keys it doesn't know; a file with a key twice is
refused (JSON readers keep the last silently); class lists and `makes` hold each name once; a flag
is written only when true; an empty map, list or note is left out.

**The form the app writes** (its export, and what git diffs and T-160's "changed release" check
compare): keys in the schema's order, map entries by name, class lists and `makes` sorted, rules
in the stylesheet's order (T-185's tables, under Order), numbers as JavaScript writes them, one tab per level, which is
what the repo's formatter writes for these files (tried on Root and Dark, 2026-12-16), so a
committed file and the export match.
No hash in the file, which would be a second copy to keep in step.

**Checked where.** The schema checks the file's shape and the names it can list (classes,
elements, tokens, spec parts, properties, units, functions, part types); the install checks the rest (T-180):
references that resolve, each value against its property's grammar (css-tree; a token or part read
checked with a stand-in of its type), types that match, the same shape twice, and the limits
T-185's tables leave to the app. A value the oldest supported browser can't draw is warned about,
not refused.

**One source.** The schema is written once in code, each key's explanation in it; the published
JSON Schema (what a code editor shows on hover) and the code's types are made from it, and its
type names come from the same code that types the tables. The lists come from the browsers' data
and the design system's exports. When the schema lands, this section's tables give way to a
pointer to it.
