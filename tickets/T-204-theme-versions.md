---
id: T-204
name: 'Theme versions: one ID, semver worked out on save'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-159, T-177, T-179, T-180, T-185, T-201, T-206]
---

## Who it's for and the problem

Site owners and theme authors. Today a new release of a theme is a new theme (a new ID) that keeps
its class and is swapped for the old one (T-177), and linking the releases of one theme was put
off (T-159, a "family ID"). That was designed around the problem: a child theme names its parent's
ID, so a new release of the parent strands it; a site's own changes are written into the theme, so
a new release loses them; and nothing says whether a release breaks what depends on it (T-201's
second plan review, item 1).

## What it should do

The owner's direction (2026-12-19), to design properly:

- A theme has one ID and a semver version per release. An installed release is never edited, so a
  version always means what was released. Several versions of a theme can be installed; one is on.
- The levels: **patch** adds nothing and breaks nothing (values change, so the look may);
  **minor** adds something a child can use (a part) and breaks nothing; **major** removes, renames
  or changes the kind of something a child or a site's changes rely on.
- The version is worked out on save from the theme's surface (its class, its parts' names, types
  and passing down, the settings a change can target) against the last release: removed or changed
  is major, added is minor, values only is patch, as Elm's `elm bump` does and
  cargo-semver-checks checks. The author doesn't choose it, so it can't be wrong.
- A child names its parent's ID and the versions it works with (`^2.3.0`). The list of themes that
  are on refuses a child outside its parent's version, unless a release of the child that fits is
  switched in the same publish.
- A site's own changes are a layer kept apart from the theme, as WordPress's theme mods are, and
  applied on whichever version is on; a draft is unpublished changes to that layer (T-201). A change
  the version on can't take is a warning and is skipped, never a failure; the same surface
  comparison finds it.
- Releasing a theme a site wrote (to the store) makes a new version from the theme and its layer.
- A doc for theme authors: how versions work, what counts as each level, that the platform sets
  it, and what a child's range means.

## To do first

Research with sources (WordPress theme mods and child themes, Shopify theme updates, npm ranges,
Elm and cargo-semver-checks), then a measured old/new table of behaviour for the owner, then a
fresh review. It changes done and planned work: T-159's new-ID rule, T-177's swap, T-179's
`parent` and `version` fields, T-180's "an installed ID is left as it is", T-185's tables, and
T-201's drafts.
