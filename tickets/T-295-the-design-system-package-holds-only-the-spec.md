---
id: T-295
name: 'The design system package holds only the spec'
epic: 'Split: a release to install'
type: feature
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-164, T-206, T-216, T-252, T-255]
---

## Who it's for and the problem

Anyone installing Sitefreq, and later any platform that adopts the spec (T-164). The design system
package carries the spec's version, but it also holds code that puts the spec into practice: the
validator and helpers for the platform's tools. That code changes without the spec changing (T-255
added `require-icon-name` and the version didn't move), so once releases are published (T-252), a
release that changes it keeps a version npm already has and isn't published, without a word.

Decided by the owner (2026-12-27): the spec package holds only what the spec states, and carries the
spec's version. What puts it into practice is the platform's, which already states the spec version
it works with, as Ajv is an implementation of JSON Schema and not part of it.

## What it should do

The line: the package keeps what the spec states, as data, and plain look-ups into it; what reads
pages, CSS or docs, or applies the spec's rules, and CSS's own facts, are the platform's.

- **Stays in the package:** the class names, kinds and meanings; the token names, kinds, meanings
  and defaults; the elements a theme may give a look to; the CSS properties a theme may set and
  where; the layout lists and the heading class pattern (each a spec fact); the text styles' classes
  and settings; the spec's version; the glossary's spec words.
- **Moves to the platform:** the validator; the properties that set corners; the text styles'
  readers and their names for authors; the longhands made from W3C's data for the build's check;
  the docs-writing tooling, with the author groups, which only the docs' front matter uses; the
  glossary's 9 editor and root-theme words.
- **The validator rules page** is made from the validator's code today. Each rule's name, type and
  description become the spec's data, which the page is made from; the platform's validator
  implements each by name.
- **The spec's version moves only with what the spec states:** the release record's spec kinds of
  name (class, token, property, element, spec part, decoration, and a composite token's part, which
  T-206 had filed as the platform's before T-216 moved the parts into the spec: the spec's shadows
  page lists a shadow's parts, which its colour class needs), where a property may be set, and
  token defaults. css-tree's rules, the platform's kinds (unit, colour space, function, type for a
  part) and the theme file's format raise only the platform's version, and
  still count as a change for themes (docs/themes.md, "For maintainers", settled in T-206). The spec
  names none of them: a theme is written in standard CSS.
- **The spec page's version rule** (changing-the-vocabulary.md, "Removing or changing a name")
  gains where a property may be set (fewer places is a major, more a minor), and anything else:
  taking away is a major, adding a minor, any other change a patch.
- **What a token or part holds** (its value type) joins the release record, as css-tree's rules
  are there: a change fails the tests until a release, which asks whether it takes something away
  or adds, and taking away raises the last change for themes, as a theme's value may no longer fit.
  It moves both versions.
- **Any other change to the package** (a meaning's wording, an entry removed) is caught by a
  fingerprint of the package in the release record: the release shows what changed and the
  maintainer says whether it takes something away, adds or neither, as for css-tree's rules (owner,
  2026-12-27). It moves the spec's version alone, never the platform's or the last change for
  themes, as what themes can use is in the record's lists. It asks even when a name changed too, so
  nothing hides behind a known change, and the package's version moves whenever its contents do.

T-164 changes with it: the validator stays with the platform when the design system moves out.

Plan, reviewed: `~/cfp-stack-parked/t295-plan.md`.

## Accepted limits

- A change to one of the spec's written rules that isn't in its data (such as "longhands only")
  changes the spec, but nothing can see it, so the spec's version doesn't move. Nothing reads the
  spec's version but the release that writes it; T-164 decides it, when another platform first
  relies on it.
