---
kind: app
for: [theme, maintainers]
---

# Themes on Sitefreq

A [theme](glossary.md#theme) on Sitefreq follows the design system's rules for themes
(docs/design-system/themes/README.md), and Sitefreq holds each of its rules in one of a few shapes.

## The shapes a rule takes

A theme's rule on Sitefreq picks out the elements it styles in one of these ways, and no other:

| It styles                                                                                                                      | Example                         |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Elements wearing one or more [vocabulary](glossary.md#vocabulary) classes                                                      | `.sf-loudness-3.sf-on-selected` |
| An element a rule may name (docs/design-system/themes/README.md, "What a rule styles"), wearing one or more vocabulary classes | `button.sf`, `a.sf-button`      |

Either can also say where the element is, by one other element's classes:

| Only where                                                        | Example                                |
| ----------------------------------------------------------------- | -------------------------------------- |
| It's inside an element wearing one or more vocabulary classes     | `.sf-depth-1 th.sf`                    |
| One of its children wears one or more vocabulary classes          | `.sl-scroll-frame:has(> .sl-scroll-x)` |
| Something anywhere inside it wears one or more vocabulary classes | `.sf-is-overflow-top:has(.sl-pin-top)` |

Either can also style the element's `::before`, `::after` or `::placeholder` in place of the
element, and apply only while the element has keyboard focus (docs/design-system/themes/README.md,
"What a rule styles").

Only one other element: the spec lets a rule name several (`.sf-depth-1 .sf-boundary th.sf`), and
Sitefreq holds none of those.

Every rule in these shapes is rewritten for the page's HTML (docs/design-system/themes/README.md,
"Rules are written for the page's HTML").

## A theme's parts in the stylesheet

A theme file names its parts plainly (`fill-color`). The stylesheet writes each one as a [custom
property](glossary.md#custom-property) named after the theme's class, `--sfp-<theme class>_<name>`:
our [root theme](glossary.md#root-theme)'s `fill-color` is `--sfp-theme-root_fill-color`.

Why: each theme names its parts freely, and themes stack, so two themes may both have a
`fill-color`. The class keeps each theme's parts apart, and a theme built on another still sets its
parent's parts by their plain names. The underscore is there because neither a class nor a part's
name can hold one: with a hyphen, `theme-root` and `fill-alpha` would meet `theme-root-fill` and
`alpha`.

## A theme and its releases

A theme file is one release of a theme. Four of its keys say which:

```json
"id": "01000000-0000-7000-8000-000000000001",
"version": "1.0.0",
"author": "sitefreq",
"parent": { "id": "01000000-0000-7000-8000-000000000000", "versions": "^2.131.0" }
```

- `id` names the theme, the same in every release of it.
- `version` is the release, `MAJOR.MINOR.PATCH` from 1.0.0. It's worked out when the theme is
  released, from what changed, never chosen.
- `author` is the store account that releases it: lower-case letters and digits, with hyphens
  between, as npm's and VS Code's publisher names. It belongs to the theme, not a release, so a
  fork is a new theme with its own author. A site's own theme leaves it out.
- `parent`, for a theme built on another, is the parent theme's ID, the same in every release of the
  theme (one built on another parent is a new theme, with an ID of its own), and the releases of it the
  theme works with, in npm's form: `^` a release of the parent. It's written when the theme is
  published.

A site may have several releases of one theme installed side by side, and one of them on. A
theme built on another reads its parent's parts and made properties by name, so it stays on
whichever release of its parent is on, as long as that release is within its `parent.versions`;
the list of themes that are on refuses one that isn't. A part or made property the parent's
release lacks is the build's to report.

Two files of one release hold the same contents when their file hashes match: the hash of the
file as Sitefreq makes it again from what it stores, less its `version`, `author` and `$schema`,
so the order a file is written in never counts and a changed note does.

## Checks, and what a platform update promises

A theme file states the Sitefreq versions it works on, as npm's `engines` does:
`"engines": { "sitefreq": ">=1.4.0" }`, `>=` the version it was made on. Whether a theme works with
a release is decided by checking what it holds, never its version: the version is read only to
advise after a rollback.

| When              | What's checked                                                                                                                                                                                                                                                                                                                                            | If it fails                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Writing the file  | The published schema, in a code editor: the file's shape, and each name against this release's (a deprecated one is marked so)                                                                                                                                                                                                                            | The editor marks it, and says why on hover                                                                                                           |
| Install           | The same schema: each name's shape, then whether this release has it                                                                                                                                                                                                                                                                                      | The file is refused whole, each fault said at its place                                                                                              |
| A platform update | Nothing of its own: the first admin page opened after it rebuilds the stylesheet, and that build checks every theme that's on                                                                                                                                                                                                                             | As for every build                                                                                                                                   |
| Every build       | Each piece of each theme that's on, on its own: each name against this release, whether a value would load from elsewhere, whether each property is set where a theme may set it, whether a property is both made from parts and set plainly, whether each value fits what it's set for, and whether themes stack and use formulas as Sitefreq holds them | The piece is kept as stored, left out, or never written, each with a warning naming it; every admin page shows the warnings until the design changes |

A piece this release doesn't support is kept as stored when Sitefreq can still write it, as a
browser keeps the CSS it can read and drops the rest: a property, an element, a unit, a function or
a colour space. It's left out when Sitefreq writes it from what the spec says of a name it no longer
has: a class, a [token](glossary.md#token), a spec part, a decoration or a part of a composite token. A rule naming such
a class or decoration goes whole, never the class alone, which would widen it; a setting goes alone.
A property set where a theme may not set it (docs/design-system/themes/README.md, "What a theme
may write") is kept as stored, with a warning saying where it may be set. So is a property made
from parts and also set plainly on the same decoration, or on none, within a theme or between a
theme and its parent: the warning goes on the child's piece, or within a theme on the plain setting,
so a child's conflict never warns on its parent. A shorthand counts as the longhands it sets, and a
side's logical and physical names as one, as which side a logical name means depends on the
direction text runs. So is a value that doesn't fit what it's set for by CSS's own definitions: a
property, or the type of the part, spec part or token it's set for. The warning says what it doesn't
fit and the reading that doesn't, by its choices (a part typed `<color> | none` read where only a
colour goes: when the part is `none`); a value holding a name this release hasn't
is left to that name's warning. Kept too, each with a warning, as Sitefreq can still write them: a
theme built on a theme that's itself built on another (themes are two levels deep), a rule setting
a formula part, a child making a property its parent makes, and a made property no rule makes. A
child's value for the whole theme for its parent's formula part is left out, as nothing would read
it. A theme that isn't the main theme goes whole, with its children, only when its class can't be
read or its parent isn't on before it. A token the main theme doesn't set, or whose value is left
out, takes its default where it has one; one with no default is named in advice, as what reads it
has no value.

Promised: the stylesheet always builds, unless the main theme's class can't be read, the stylesheet
is over the most that's stored, or Sitefreq itself has a bug. Then nothing is rebuilt, visitors
keep the stylesheet stored before, and admins are told why. Nothing is kept unsupported or left out
without a warning naming it, and nothing that would load from elsewhere (`url()`, `src()`, an
address as text in `image()` or `image-set()`, or a read there, which could hold one) is ever
written. Not promised: that a theme looks as
its author meant after an update. A name is deprecated for at least one release before a later one
removes it (changing-the-vocabulary.md, "Removing or changing a name"), so its theme's author has
that long to change it.

The detailed rules are the published schema's (`api/themes/theme.schema.json`), shown on hover in a
code editor.

**For maintainers.** A release is made by `pnpm sitefreq:release`, which keeps a record of what
themes can use (`api/last-release.json`); `pnpm test` fails until a change to it is released. The
last version that changed what themes can use rises with a name of any kind removed, an update of
css-tree or mdn-data that takes something away from a property themes can use, a change to the
theme file's format that takes something away, or a property's place made stricter (where a theme
may set it); that rise is a major of the platform and the spec. After such an update the record's
test lists the rules that changed: read them, decide whether any takes something away, and release
with `--grammar takes-away` or `--grammar adds`. A change to the theme file's format (its published
schema, less its lists of names, descriptions and examples) is released the same way, with
`--format takes-away` or `--format adds`. If one removes a name themes may use, deprecate the name
in a release first (its mark in the design system's lists, or the platform's list in
`api/src/domain/releaseNames.ts`) and update after.

Root and Dark are versioned by the platform's releases: the record holds each one's version, file
hash and what its children and pages rely on (its class, its parts and the properties it makes),
so `pnpm test` fails on any edit to Root or Dark until a release. The release writes each one's
`engines` when the last change for themes rises, then its version, risen from the record's as a
published theme's is: a major when something relied on goes or changes, a minor when something is
added, a patch for anything else. Dark's `parent.versions` is written `^` Root's new version only
when Dark changes too or Root's leaves its range, as the app writes a child's range when the child
is published.
