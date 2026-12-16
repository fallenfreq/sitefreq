---
id: T-179
name: 'Theme files'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-116, T-159, T-160, T-177, T-180, T-182, T-185, T-190]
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

- One JSON file per theme in the platform's `themes/` folder: Root and Dark, keeping their IDs.
  Pink becomes Somefreq's own theme file (owner, 2026-12-15: it's Somefreq's Easter egg, and it
  tests a site's own themes from the start). The format is T-159's "Bundled theme file" (id,
  name, class, version, tokens, rules; no root flag, order or database ids), checked by a schema.
  Rules may be listed in any order: the stylesheet's order doesn't come from it (T-185's fourth review, owner item 5).
- The format ("The format", below) is checked by a JSON Schema. The owner signs it off before
  Root and Dark are written in it.
- Root and Dark are written from T-185's mapping, checked by the schema. Loading them, replacing
  the seed's theme data, and the check that their stylesheet is today's except for T-185's new
  behaviours are T-190's.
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

**A value**, one JSON form per piece kind (T-185's tables, under a piece's kinds):

| Piece              | Written                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Number             | `0.85`; a yes-or-no value is `1` or `0`                                                                                                                                     |
| Number with a unit | `{ "value": 0.25, "unit": "em" }`: the W3C format's dimension, with more units (`px`, `rem`, `em`, `lh`, `%`, `deg`, `ms`). A length or a time always has its unit, `0` too |
| Colour             | `{ "colorSpace": "srgb", "components": [1, 0.8, 0.9], "alpha": 1 }`, the W3C format's, `alpha` always written and no `hex`; a component `"none"`                            |
| Keyword            | `"transparent"`, matched exactly against the property's or type's keywords; the CSS-wide keywords (`unset`, `inherit`…) aren't among them                                   |
| The current colour | `"currentColor"`, in exactly that spelling (not a keyword: `currentcolor` is left off the keyword lists)                                                                    |
| Text               | `{ "text": "…" }`                                                                                                                                                           |
| Unset              | `null`, only as the whole value of a rule's part setting (clearing a part)                                                                                                  |
| Reads a token      | `{ "token": "--sf-shadow-md", "role": "color" }`, the role only for a composite                                                                                             |
| Reads a part       | `{ "part": "fill-alpha" }`, `{ "parentPart": "…" }`, `{ "specPart": "--sf-divider" }`: whose part it is by the key, never by its spelling                                   |
| First that's set   | `{ "firstSet": [ … ] }`, two or more                                                                                                                                        |
| Operation          | `{ "op": …, "of": [ … ] }`, below                                                                                                                                           |
| Composite          | its roles as keys, below                                                                                                                                                    |
| List               | `[ … ]`, two or more; a space-separated sequence: `{ "sequence": [ … ] }`, two or more                                                                                      |

**Operations**, each with its pieces in order (checked by the schema): `plus`, `times` and `min`,
two or more; `minus` `[a, b]`; `mix` `[colour, amount, colour]`, with a `colorSpace`, as CSS writes
`color-mix(in srgb, A 30%, B)`; `alpha` `[colour, alpha]`; `scaleLightness`, `shiftLightness`,
`scaleChroma`, `shiftChroma` and `shiftHue` `[colour, amount]`, always in `oklch`, whose channels
they're named after ("strength" is the editor's word for chroma, as "current colour" is for
`currentColor`).

**Composites**, roles by the W3C format's names where it has the type: shadow `color`, `offsetX`,
`offsetY`, `blur`, `spread`, and `inset` (the keyword `"inset"`, only when inset); a gradient is
ours, `{ "direction": …, "stops": [ { "color": …, "position": … } ] }`, as the W3C one is a bare
list of stops with no direction; a transition's timing function is a keyword. A type the root
theme doesn't use (border, transform) gets its roles when a theme first needs it: a new kind
doesn't change a file already written.

**One form throughout.** Every object refuses keys it doesn't know; a file with a key twice is
refused (JSON readers keep the last silently); class lists and `makes` hold each name once; a flag
is written only when true; an empty map, list or note is left out.

**The form the app writes** (its export, and what git diffs and T-160's "changed release" check
compare): keys in the schema's order, map entries by name, class lists and `makes` sorted, rules
in the stylesheet's order (T-185's tables, under Order), numbers as JavaScript writes them, two-space indents.
No hash in the file, which would be a second copy to keep in step.

**Checked where.** The schema checks the file's shape and the names it can list (classes,
elements, tokens, spec parts, properties); the install checks the rest (T-180): references that
resolve, types that match, the same shape twice, and the limits T-185's tables leave to the app.
The schema is written once in code; the published JSON Schema and the code's types are made from
it, and its type names come from the same code that types the tables.
