---
id: T-204
name: 'Theme versions: one ID, semver worked out on save'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-159, T-160, T-177, T-179, T-180, T-185, T-201, T-206]
---

## Who it's for and the problem

Site owners and theme authors. Today a new release of a theme is a new theme (a new ID) that keeps
its class and is swapped for the old one (T-177), and linking the releases of one theme was put
off (T-159, a "family ID"). That was designed around the problem: a child theme names its parent's
ID, so a new release of the parent strands it, and nothing says whether a release breaks what
depends on it (T-201's second plan review, item 1). A theme's `version` is a label its author
writes that nothing reads (Root says 2.131.0, Dark 1.0.0).

## What it should do

Agreed with the owner, 2026-12-19. Research with sources:
`~/cfp-stack-parked/t204-review/research-2026-12-19.md`.

- **A theme has one ID and a semver version per release.** An installed release is never edited,
  so a version always means what was released. Several versions of a theme can be installed; one
  is on. Switching versions, either way, is a publish (T-201).
- **The version is worked out on save**, never chosen by the author, so it can't be wrong. A save
  compares the theme with its last release, as Elm's `elm diff` does (Elm's registry refuses a
  version that doesn't match; no theme platform found works its version out):
    - **Major:** a part is removed or renamed, or its type or passing down changes; or the theme's
      class changes. What a child or a page relies on.
    - **Minor:** a part is added. Something a child can use; nothing breaks.
    - **Patch:** anything else, reworking the rules included. The look may change; nothing that
      depends on the theme breaks.
      A rename counts as a removal and an addition, so it's major, as Shopify and Ghost treat a renamed
      setting.
- **A child names its parent's ID and the versions it works with** (`^2.3.0`, npm's ranges). The
  list of themes that are on refuses a child outside the version of its parent that's on, unless a
  release of the child that fits is switched in by the same publish. Children stay two levels deep
  (T-185).
- **Editing a theme is a draft holding only the changes** against the version that's on (T-201's
  "Drafts, preview and publish"). Publishing merges them into a new version, its number worked out
  then:
    - The site's own theme: a new version of it.
    - Someone else's (the platform's, or one installed from elsewhere): a fork, the site's own theme
      from then on, under a new ID, keeping the class so it swaps in for the original (T-177), and
      noting the theme and version it was made from. It doesn't get the original's later releases:
      taking one means redoing the edits. Merging them is later work, if ever. Forking a parent
      asks which of its installed children to fork with it; those forks name the parent's fork.
    - To build on a theme and keep its releases, make a child of it instead.
- **A doc for theme authors:** how versions work, what counts as each level, that the platform
  works it out, what a child's range means, and fork or child.

### Accepted limits

- A change of look is a patch: the version guards what depends on a theme, not its look (Elm's
  diff misses visual changes the same way; Shopify calls a visual change minor).

### Costs

- A publish makes a whole version: the database can copy the unchanged rows in one statement, but
  Cloudflare counts each copied row as written, and one more for each index the row is in
  (D1's pricing page); Root and Dark were 2,706 rows together (T-180's "Measure first"), against
  the free plan's 100,000 writes a day. Draft saves write only the changes. Old versions stay until
  an admin deletes them (an off one can be).
- Each version stays whole, simple to read, build and delete (owner, 2026-12-19). A publish is an
  admin's act on their own Cloudflare account, so the limit is theirs to know: documented, and
  if it bites, a warning on publish or a cap on publishes a day. Storing only a version's changes
  (as git shares what didn't change) was put aside: every read would follow a chain of versions,
  a removal would need a marker, and T-185's tables would change shape.

### What it changes

Each ticket gets a line pointing here when this is built; done ones keep their text.

- T-159 (done): "a revised theme gets a new ID" and the deferred family ID give way to one ID with
  versions.
- T-177 (done): a new release is a new version of the same ID, swapped in the same way. Two
  versions of one theme can't both be on, as they share a class.
- T-179: `id` names the theme, not a release; `version` is worked out, not written by hand; a child
  gives the versions of its parent it works with beside `parent`. A change to the signed-off format,
  shown to the owner first.
- T-180: "an installed ID is left as it is" becomes an installed ID and version.
- T-185: a theme's rows are keyed by a release, not by the theme.
- T-201: the draft table's whole copy gives way to the draft above.
- T-160: its "changed release" check refuses a changed released version, not a changed ID.

Before the first release others can install (T-160), Root and Dark change under their IDs and
versions as today (T-179).
