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

A rule in any state (`"inAnyState": true` in its file) applies whether or not its classes' browser
states do (`.sf-on-hover`, not `.sf-on-hover:hover`); its other element's classes keep theirs. It
names one of the [state classes](glossary.md#state-class) for a browser state among its own classes, or it's refused.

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

## Light or dark

Every theme says whether it's light or dark, with `colorScheme`, a child too:

```json
"colorScheme": "light"
```

Sitefreq writes it as CSS's `color-scheme` wherever the theme starts: on the page for the main theme,
and on each element wearing a theme's class, the page's own when it's the light or dark theme. The
browser then draws its own parts to match, such as scrollbars and form controls; with none, it draws
them light on a dark page too. A child says it as well, since it isn't taken from its parent: left
out, a child worn on a box would take the scheme of the theme around it. It's Sitefreq's own
setting, not the design system's. A theme's rule may still set `color-scheme` on a box inside its
area.

## Code's colours

A theme names the colours of its code with `codeColors`, by the name of one of highlight.js's
[base16](https://github.com/tinted-theming/home) schemes:

```json
"codeColors": "ros-pine-dawn"
```

A theme that leaves it out has its parent's, and a main theme `ros-pine-dawn`. It's Sitefreq's own
setting, not the design system's.
The published schema lists the names, so a code editor offers them.

Each part has one job. highlight.js splits code into its kinds of word (a name, a number, a comment),
each wearing a class of its own. The stylesheet holds one set of rules for those classes, each reading
its colour by name. A theme's scheme gives the colours, wherever that theme starts, so code follows
the light and dark themes as everything else does. They're in the layer above an element's own look
(`sf-bundle`), so a theme's rule for a code block can't change its background or text colour, which the
scheme gives; a variant, a state or a colour an author puts on the block does.

A value reads one of the scheme's colours by what it's for, `{ "codeColor": "background" }`, code's
background, the only one so far. It's the scheme of the theme where it's read, so a child with
other code colours gets its own. A [token](glossary.md#token)'s value, and a child's value for its parent's part across
the whole theme, read only tokens, so not this.

**For maintainers.** The schemes are made from the installed highlight.js
(`pnpm --filter @sitefreq/api code:schemes`), and a test says when an update changes them. Only the
schemes that share its base16 rules are offered: each is 13 colours, not a stylesheet.

## A theme and its releases

A theme file is one release of a theme. Four of its keys say which:

```json
"id": "01000000-0000-7000-8000-000000000001",
"version": "1.0.0",
"author": "sitefreq",
"parent": { "id": "01000000-0000-7000-8000-000000000000", "versions": "^2.131.0" }
```

- `id` names the theme, the same in every release of it.
- `version` is the release, `MAJOR.MINOR.PATCH` from 1.0.0 ("What a version says", below).
- `author` is the store account that releases it: lower-case letters and digits, with hyphens
  between, as npm's and VS Code's publisher names. It belongs to the theme, not a release, so a
  fork is a new theme with its own author. A site's own theme leaves it out.
- `parent`, for a theme built on another, is the parent theme's ID, the same in every release of the
  theme (one built on another parent is a new theme, with an ID of its own), and the releases of it the
  theme works with, in npm's form: `^` a release of the parent. It's written when the theme is
  released.

A site may have several releases of one theme installed side by side, and one of them on. A
theme built on another reads its parent's parts and made properties by name, so it stays on
whichever release of its parent is on, as long as that release is within its `parent.versions`;
the list of themes that are on refuses one that isn't. A part or made property the parent's
release lacks is the build's to report.

Two files of one release hold the same contents when their file hashes match: the hash of the
file as Sitefreq makes it again from what it stores, less its `version`, `author` and `$schema`,
so the order a file is written in never counts and a changed note does.

### What a version says

A version says what a change means for the themes built on a theme and the pages using it, by what
they rely on: its class, its parts and the properties it makes from parts.

| Rise  | When                                                                                                                                                                                |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Major | The class changes; a part or a made property goes; or a part changes its type, whether it passes down, or whether it has a formula. A new name for a part is one gone and one added |
| Minor | A part or a made property is added                                                                                                                                                  |
| Patch | Anything else, a change of look included                                                                                                                                            |

It's worked out when the theme is released, from what changed, never chosen. A file whose version
is written by hand is held to it when it's installed: compared with the newest installed release
below it, it rises by at least what changed. A higher rise is taken. A file older than a release
already installed isn't compared with that one.

A child's `^` range takes its parent's later minors and patches, and not its next major, which may
have taken away something the child uses. Its author checks the child on that major, then releases
it with a new range.

To change someone else's theme and keep getting its releases, build a child on it. A copy under a
new ID is a theme of its own, and gets none of them.

## Installing a theme

A theme installs whole or not at all, and arrives off, so nothing visitors see changes until it's
switched on. An admin adds one from its file on the themes page ("Managing a site's themes", below),
which says every reason a file is refused.

The install stops at the first of these that refuses the file, and says what's wrong there:

1. **The Sitefreq it needs.** A theme made on a newer Sitefreq waits for the update.
2. **Already installed.** The same `id` and `version` is left as it is, whatever the file holds, as a
   release never changes. A changed file needs a new version.
3. **Its age and its form.** A theme made before the last change to what themes can use is refused
   for now. Any other is checked against the schema.
4. **What it refers to.** Each part it sets or reads is one it has, or its parent's; each property a
   rule makes has a formula, or a parent that may have one; and no two rules style the same elements.
5. **The theme it's a release of.** Its author and its parent are the installed theme's, and its
   version rises by at least what changed ("What a version says", above).
6. **Its parent.** A release of it in the child's range is installed, on or off, and the child is
   checked against the newest one. The parent is a main theme, and its class isn't the child's.
7. **The checks of every build** (below), with its parent under it. What's broken or unsafe refuses
   the file; what's only untidy is a warning, and it installs.

| A build's finding                                                                                                                                              | At install |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| A piece left out or never written, such as [tokens](glossary.md#token) that read each other in a loop, or a child's token that closes one through its parent's | Refused    |
| A value that doesn't fit what it's set for                                                                                                                     | Refused    |
| A property set where a theme may not set it                                                                                                                    | Refused    |
| A property both made from parts and set plainly                                                                                                                | Refused    |
| A child making a property its parent makes: it sets the parent's part instead                                                                                  | Refused    |
| A shadow size (`--sf-shadow-md`) that isn't one shadow: several, another token, or `none`. For no shadow, give it lengths of 0 and the colour `transparent`    | Refused    |
| A main theme leaving out a token with no default. A theme that takes the rest from another is that theme's child, and names it                                 | Refused    |
| A deprecated name                                                                                                                                              | A warning  |
| A made property no rule makes                                                                                                                                  | A warning  |
| A rule setting a formula part                                                                                                                                  | A warning  |

An install counts as a design save: another tab with the design open is asked to reload before its
next one. It's one database write, so a theme too large for one isn't installed. Cloudflare's free
plan takes 100,000 rows written a day, and a theme the size of Root counts for about 16,500, so
about six such installs fit in a day.

## A new site's design

A site with no theme on is new. Its deploy sets its design up: it installs this Sitefreq's Root and
Dark as above, turns them on, Root as the main theme and Dark as the dark one, gives the site the
default [collapse](glossary.md#collapse) widths if it has none, and stores its stylesheet, all as one
save. So a site is styled from its first deploy, before anyone
signs in.

If the deploy couldn't, the first admin to open the site sets it up the same way from their page. It
says so while it works, and says why if it can't; the next admin visit then carries on from where it
stopped. A visitor's page never does it, and shows no styles until it's done.

The last theme that's on can't be turned off, so a site is set up once. If a site's themes were all
removed some other way, by a change to its database, the next deploy or admin visit sets it up again.

**For maintainers.** The deploy's part is `api/src/node/newSiteSetup.ts`; the page's,
`client/src/services/designSetup.ts`; the server's, the "new" answer and turning the themes on, is in
`api/src/domain/siteDesign.ts`.

## Managing a site's themes

The themes page (`/admin/themes`) lists a site's themes: those that are on, in order, the first the
main theme, then those that are off; and above them, which the site is drawn in ("Light and dark").

**A change is the admin's alone until it's published.** Turning a theme on or off, the order, the main
theme, the light and the dark one and going to another version each show at once on every page but the editor, for that admin only,
with a bar to publish or discard them. The editor is drawn as visitors have the site, as what it offers
an author comes from the published design. Publishing stores which themes are on, which two the site is
drawn in, and the stylesheet built from them together, so visitors get all of it or none.

**Only what can be done is offered**, by the same rules the server holds a list to: at least one theme is
on; a theme built on another comes after it, on a release of it that it works with; no two share a class;
a theme is on at one release. A switch that can't be moved says why. Turning a theme off, or going to another
release of it, takes those built on it along where it must: each version says beforehand what goes with it, and
the bar says all that's changed.

**If the themes are changed somewhere else meanwhile**, the changes can only be discarded, never
published over the others.

**A newer Root or Dark** that came with an update of Sitefreq is offered on its card, never switched to by
itself. It's installed when it's published, so a site that doesn't take it stores nothing. The release before
stays, to go back to, until it's deleted.

**Deleting** is of a release that's off, and takes the theme with its last one. A theme isn't deleted while
one built on it is installed, and what this Sitefreq brings can only be turned off. Deleting a theme the size of
Root counts for about 2,700 of the free plan's 100,000 rows a day.

### Light and dark

An admin picks the site's **light theme** and its **dark theme** there, and that's what everyone gets once it's
published. A visitor starts in the one their device asks for, and the dark mode switch changes to the other; their
browser remembers it. With no dark theme the site is never dark, and visitors see no switch.

Turning a theme on only makes it available, to wear on a part of a page; picked as the light or the dark one, it's
worn by every page. Either can be the main theme or one built on it. Another theme's child can't: a page is always
drawn in the main theme, and the child's look is mostly its own parent's rules, which don't apply there. The two are
never the same theme.

When one of them can't be any longer (it's turned off, or another theme is made the main one), light goes back
to the main theme and dark to none, and the bar says so.

A change of the page's theme (the switch, a person's own theme, an admin's preview) cross-fades the whole page in one
go, over 2.5 times the theme's base motion length (`--sf-motion_duration`), so every colour changes together. The theme the page starts
in shows at once, and so does a change in a browser without view transitions. Chrome sends the pointer nowhere while
the page cross-fades, so a click then is lost.

### A person's own themes

Anyone can pick a light and a dark theme of their own, from those the site's could be: with a right click on the dark
mode switch, or on the Account page when they're signed in. The switch then changes between their two. It changes
nothing for anyone else, and only their browser remembers it, so it isn't on their other devices. The first choice in
each list goes back to the site's. A theme they picked that's since been turned off is the site's again. On a site with
no dark theme there's no switch to click, so only those who are signed in can pick.

### Making a theme of your own from another

To change a few things and keep getting the theme's releases, build a theme on it: a file with an `id`
of its own, its `parent`, and only what it changes.

To take a theme over whole, make a copy of its file (a fork). It's then a theme of its own, and gets none of
the original's releases:

1. Give it a new `id` (a UUID), or it's taken for a release of the original, and the original's release with
   that version is never offered.
2. Give it a `name` (one line, at most 64 characters) and a `class` of its own. With the original's class it takes the original's place on pages, and
   the two can't be on together.
3. Set `version` to `1.0.0`, and leave `author` out.

Then add the file on the themes page.

## What relies on a theme

A theme can be off, so what relies on one asks whether it's on: `usePageThemesStore()`, by the theme's
class (`isThemeOn('theme-dark')`). It's about the page as it's drawn, an admin's unpublished changes included. The
stylesheet says which themes it was built from, in `--sitefreq-themes-on` on the root, and the store reads it from
there; where a stylesheet doesn't say, every theme is taken to be on.

Dark mode is the example. The stylesheet says the site's light and dark themes too ("Light and dark", above), in
`--sitefreq-light-theme` and, where there's a dark one, `--sitefreq-dark-theme`; one that doesn't say, built before it
could, is taken to have the main theme and Dark. The page's first script puts it in one of the two before
anything is drawn, and `useDarkModeStore()` after it. With no dark theme the page is light whatever was asked
for, so everything that follows the store is right with no check of its own. A visitor sees no dark mode
switch; an admin sees one that can't be pressed, which says why.

The store also takes a light and a dark theme of the person's own (`pickOwn`; "A person's own themes", above). They
count while the site has them on, and aren't drawn over an admin's unpublished changes.

## Checks, and what a platform update promises

A theme file states the Sitefreq versions it works on, as npm's `engines` does:
`"engines": { "sitefreq": ">=0.1.0" }`, `>=` the version it was made on. Whether a theme works with
a release is decided by checking what it holds, never its version: the version is read only to
advise after a rollback.

| When              | What's checked                                                                                                                                                                                                                                                                                                                                            | If it fails                                                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Writing the file  | The published schema, in a code editor: the file's shape, and each name against this release's (a deprecated one is marked so)                                                                                                                                                                                                                            | The editor marks it, and says why on hover                                                                                                                                                                                                           |
| Install           | The same schema, then each step of "Installing a theme" above, every build's checks among them                                                                                                                                                                                                                                                            | The file is refused whole, each fault said at its place; what's only untidy is a warning                                                                                                                                                             |
| A platform update | Nothing of its own: the site's deploy rebuilds the stylesheet, or else the first admin page opened after it, and that build checks every theme that's on                                                                                                                                                                                                  | As for every build                                                                                                                                                                                                                                   |
| Every build       | Each piece of each theme that's on, on its own: each name against this release, whether a value would load from elsewhere, whether each property is set where a theme may set it, whether a property is both made from parts and set plainly, whether each value fits what it's set for, and whether themes stack and use formulas as Sitefreq holds them | The piece is kept as stored, left out, or never written, each named on its theme's card (the themes page) as an error or a warning, as install would rate it, and every admin page says there are errors, or else warnings, until the design changes |

A piece this release doesn't support is kept as stored when Sitefreq can still write it, as a
browser keeps the CSS it can read and drops the rest: a property, an element, a unit, a function or
a colour space. It's left out when Sitefreq writes it from what the spec says of a name it no longer
has: a class, a [token](glossary.md#token), a spec part, a decoration, a part of a composite token or a scheme for
code's colours. A rule naming such
a class or decoration goes whole, never the class alone, which would widen it; a setting goes alone.
A property set where a theme may not set it (docs/design-system/themes/README.md, "What a theme
may write") is kept as stored, with a finding saying where it may be set. So is a property made
from parts and also set plainly on the same decoration, or on none, within a theme or between a
theme and its parent: the finding goes on the child's piece, or within a theme on the plain setting,
so a child's conflict is never named on its parent. A shorthand counts as the longhands it sets, and a
side's logical and physical names as one, as which side a logical name means depends on the
direction text runs. So is a value that doesn't fit what it's set for by CSS's own definitions: a
property, or the type of the part, spec part or token it's set for. The finding says what it doesn't
fit and the reading that doesn't, by its choices (a part typed `<color> | none` read where only a
colour goes: when the part is `none`); a value holding a name this release hasn't
is left to that name's finding. Kept too, each with a finding, as Sitefreq can still write them: a
theme built on a theme that's itself built on another (themes are two levels deep), a rule setting
a formula part, a child making a property its parent makes, a made property no rule makes, and a
shadow size that isn't one shadow. A
child's value for the whole theme for its parent's formula part is left out, as nothing would read
it. A theme that isn't the main theme goes whole, with its children, only when its class can't be
read or its parent isn't on before it. Tokens that read each other in a loop are left out,
each naming the loop, as a browser would give none of them a value. On a child's area its parent's
tokens and the main theme's are set too, so a child's token can close a loop through theirs: the
child's is left out and theirs stay, as a child's conflict is never named on its parent. A token the main theme doesn't set, or whose value is left
out, takes its default where it has one; one with no default is named in advice, as what reads it
has no value.

Promised: the stylesheet always builds, unless the main theme's class can't be read, the stylesheet
is over the most that's stored, or Sitefreq itself has a bug. Then nothing is rebuilt, visitors
keep the stylesheet stored before, and admins are told why. Nothing is kept unsupported or left out
without a finding naming it, and nothing that would load from elsewhere (`url()`, `src()`, an
address as text in `image()` or `image-set()`, or a read there, which could hold one) is ever
written. Not promised: that a theme looks as
its author meant after an update. From 1.0.0 a name is deprecated for at least one release before a
later one removes it (changing-the-vocabulary.md, "Removing or changing a name"), so its theme's
author has that long to change it.

The detailed rules are the published schema's (`api/themes/theme.schema.json`), shown on hover in a
code editor.

**For maintainers.** A release is made by `pnpm release`, which
runs `pnpm sitefreq:release`. It keeps a record of what
themes can use (`api/last-release.json`), and the next release works out what a change to it since
makes that release. The
last version that changed what themes can use rises with a name of any kind removed, an update of
css-tree or mdn-data that takes something away from a property themes can use, a change that takes
something away from what a [token](glossary.md#token) or part holds, or from the theme file's
format, or a
property's place made stricter (where a theme may set it); that rise is a breaking release of the
platform. Until launch the platform and the spec are on 0.x, where each kind of change raises one
number less, as npm's `^` reads 0.x: a breaking change the minor, anything else the patch. The
release command takes the kind of change (`major`, `minor` or `patch`) and raises the number it
means; with `--rc` it makes a pre-release of that version.

After an update of css-tree or mdn-data the release stops and lists the rules that changed: read
them, decide whether any takes something away, and release again with `--grammar takes-away` or
`--grammar adds` (`pnpm release -- --grammar adds`). A change to what a kind of token, a spec part or a composite token's part holds
is released the same way, with `--value-types`, and a change to the theme file's
format (its published schema, less its lists of names, descriptions and examples) with `--format`.
A format that takes something away is a new one: the release begins today's entry in the list of
formats (`api/src/domain/themeFileFormats.ts`) at the version it makes. Once a theme made before the
last change for themes can be installed, the files made before get an entry of their own.

The spec's version moves only for what the spec states (changing-the-vocabulary.md, "Removing or
changing a name"): css-tree's and mdn-data's rules, the platform's own kinds of name and the theme
file's format move the platform's alone. The record also holds a fingerprint of what the spec
package ships, which only the release reads: when it differs, the release shows what changed in the
package since the last release and asks whether that takes something away, adds or neither
(`--spec takes-away`, `adds` or `neither`), a major, minor or patch change of the spec's version
alone.

From 1.0.0, if an update removes a name themes may use, deprecate the name in a release first (its
mark in the design system's lists, or the platform's list in `api/src/domain/releaseNames.ts`) and
update after.

Root and Dark are versioned by the platform's releases: the record holds each one's version, file
hash and what its children and pages rely on (its class, its parts and the properties it makes),
so `pnpm test` fails on any edit to Root or Dark until a release. The release writes each one's
`engines` when the last change for themes rises, then its version, risen from the record's as any
released theme's is: a major when something relied on goes or changes, a minor when something is
added, a patch for anything else. Dark's `parent.versions` is written `^` Root's new version only
when Dark changes too or Root's leaves its range, as the app writes a child's range when the child
is released.
