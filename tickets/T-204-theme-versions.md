---
id: T-204
name: 'Theme versions: one ID, semver worked out when published'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-19
completed:
related: [T-159, T-160, T-177, T-179, T-180, T-181, T-185, T-201, T-206, T-224, T-232]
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
  is on: the list of themes that are on holds one release per theme, whatever its class (a major
  release may change the class; review 1, item 11). Switching versions, either way, is a publish
  (T-201).
- **A theme names its author**: a theme store account, a person's main account on the platform,
  as a VS Code extension names its publisher and npm a package's owners. Only its author's account
  releases its versions to the store, and the store refuses a version number it already has. A
  theme made on a site by someone without a store account has no author: it's that site's, used
  only there, and gets one if it's ever released. Making and editing themes needs no account;
  only releasing does. Until the store exists (T-160), Root and Dark name Sitefreq. Accounts and
  the store's checks are built with the store (owner, 2026-12-19; review 1, item 6).
- **The version is worked out when it's published**, never chosen by the author, so it can't be
  wrong; the editor shows what it will be. A publish compares the theme with its newest release
  the site has, as Elm's `elm diff` does (Elm's registry refuses a version that doesn't match; no
  theme platform found works its version out), and raises that release's number. A site that went
  back to 2.3.0 and edits it is compared with 2.4.0, so what 2.4.0 added and the edit lacks counts
  as removed. A theme's first release is 1.0.0, never 0.x, where npm's ranges mean something else
  (review 1, item 7):
    - **Major:** a part is removed or renamed, or its type or passing down changes, or it changes
      between a `default` and a `formula` (a worked-out part, which no rule sets); a made property
      is removed or renamed; or the theme's class changes. What a child or a page relies on.
    - **Minor:** a part or a made property is added. Something a child can use; nothing breaks.
    - **Patch:** anything else, reworking the rules included. The look may change; nothing that
      depends on the theme breaks.
      A rename counts as a removal and an addition, so it's major, as Shopify and Ghost treat a
      renamed setting.
      Tokens aren't in it: a main theme must give every token without a default a value (a
      new install check, T-180; T-206), as the stylesheet makes classes from them and a missing
      one drops a class pages wear; a child's token values only override its parent's (review 1,
      item 4).
- **A theme file's version is checked too.** The platform's own files are edited in the repo, not
  published in the app: a command works out a file's version from the last released file, and the
  tests fail when a committed file's version isn't the worked-out one. At install, when an earlier
  release of the same theme is installed, the file is compared with the newest installed release
  below its version, and its version must have risen by at least the level of change found
  (additions: the middle number or the first; a removal: the first), not by an exact number, as a
  site may have skipped releases: one on 2.3.0 can install 2.5.0. A version that claims a smaller
  change is refused with a message (owner, 2026-12-22, T-180). An ID and version already installed is "already
  installed", by ID and version alone: a published version's contents never change, as the release
  refuses a republished version, as npm does (T-224's release record for the platform's themes, the
  theme store for others'). Once refused at install by contents (review 1, items 6 and 8); moved to the release,
  where it can happen (owner, 2026-12-24).
- **A theme's parent never changes** (owner, 2026-12-24): it belongs to the theme, not a release, as
  the author does. A main theme stays one and a child keeps its parent, so themes stay two levels
  deep; one built on another parent is a new theme.
- **A child names its parent's ID and the versions it works with** (`^2.3.0`, npm's ranges). The
  app writes it at publish, `^` the parent's version that's on, so it isn't typed and can't be
  wrong. The list of themes that are on refuses a child outside the version of its parent that's
  on, unless the same publish switches in a release of the child that fits or turns the child off
  (review 1, item 10). Children stay two levels deep (T-185).
- **A child reaches its parent's parts and made properties by name**, as its file writes them,
  matched against the parent's release that's on when the stylesheet is built. Stored as links to
  one release's rows, a child would stay on that release whatever its range said, and that
  release couldn't be deleted. The trade: the database no longer refuses a child reading a part
  its parent lacks; switching the parent in refuses it instead, as removing a part is major and
  falls outside the child's range, and the build's read-back is the last check (review 1, item 1).
- **Editing a theme is a draft holding only the changes** against the version that's on (T-201's
  "Drafts, preview and publish"). A draft is one stored row: the release it's made from and its
  changes to that release's theme file as a JSON Patch (RFC 6902), the standard form for changes
  to a JSON document, so a removal is the patch's own `remove` and the theme tables don't change
  shape. Not JSON Merge Patch (RFC 7396), where `null` means delete while a theme file uses `null`
  to clear a part; not the whole edited file, as Root's is 208 KB, over D1's 100 KB statement
  limit (review 1, item 2). Preview and publish apply it to the file in the admin's browser.
  Publishing there checks only the values the draft changed, keeps the rest as read (what the
  running release can't write is left out, listed for the admin first; what it doesn't support is
  kept with its warning; T-206), and
  writes the whole new version through the one function that writes values (T-185) as one batch
  (review 1, item 3). What the publish makes:
    - A theme whose author is the admin publishing, or one with no author made on this site: a new
      version of it.
    - Anyone else's (the platform's, or one installed from elsewhere): a fork, under a new ID,
      authored by the admin (or none, without a store account), keeping the class so it swaps in
      for the original (T-177). It starts at 1.0.0 and notes the theme and version it was made
      from, as a note, not a link, so the original can still be deleted. It doesn't get the
      original's later releases: taking one means redoing the edits. Merging them is later work,
      if ever.
    - Forking a parent asks which of its installed children to fork with it; those forks name the
      parent's fork, with `^` its version. Switching the fork in turns off the original's children
      that weren't forked, in the same publish, and the publish says which (review 1, item 9).
    - To build on a theme and keep its releases, make a child of it instead.
- **The platform version a theme was made on** (T-206) is a key of its own beside `version`
  (`engines: { "sitefreq": ">=1.4.0" }`), written by the app at publish as the running platform's
  version, never typed; it isn't part of the theme's own version, which tracks what depends on the
  theme (review 1, item 12). From T-206: after an update the build's warnings offer a newer
  installed release of a theme they name; opening a theme shows its warnings, publishing keeps
  what's unsupported and leaves out what can't be written, and a draft's change that no longer
  applies is skipped and listed.
- **A doc for theme authors:** how versions work, what counts as each level, that the platform
  works it out, what a child's range means, authors and accounts, fork or child, and the free
  plan's writes (below).

### Accepted limits

- A change of look is a patch: the version guards what depends on a theme, not its look (Elm's
  diff misses visual changes the same way; Shopify calls a visual change minor).
- After a change that breaks themes (T-206), a platform update offers the new Root on the themes page
  (T-232), installed when it's published, so each site keeps the Root that's on, built keeping what still works, until
  an admin switches the new one in (one publish); the warning offers it. The platform
  never switches a theme by itself, which would change a site's look unasked. A site that forked
  Root redoes its edits on the new Root (owner, 2026-12-19; review 1, item 12).

### Costs

- A publish makes a whole version: Cloudflare counts each row written, and one more for each
  index the row is in (D1's pricing page). An install of Root counts as 16,504 writes (T-180's "The
  measurement", 2026-12-24), so about six a day fit the free plan's 100,000. Draft saves write only the changes. Old versions stay until an admin deletes them (an
  off one can be).
- Each version stays whole, simple to read, build and delete (owner, 2026-12-19). A publish is an
  admin's act on their own Cloudflare account, so the limit is theirs to know: documented, and
  if it bites, a warning on publish or a cap on publishes a day. Storing only a version's changes
  (as git shares what didn't change) was put aside: every read would follow a chain of versions,
  a removal would need a marker, and T-185's tables would change shape.

### What it changes

Each ticket gets a line pointing here when this is built; done ones keep their text.

- T-159 (done): "a revised theme gets a new ID" and the deferred family ID give way to one ID with
  versions; its table's "Update the platform: import new IDs" becomes new releases.
- T-177 (done): a new release is a new version of the same ID, swapped in the same way; the list
  holds one release per theme.
- T-179: `id` names the theme, not a release; `version` is worked out, not written by hand; new
  keys for the author, the platform version it needs (T-206, which also drops `format`), the
  parent's versions beside `parent`, and a fork's "made from". A change to the signed-off format, shown to the owner first.
- T-180: "an installed ID is left as it is" becomes an installed ID and version, with the version
  check above (the same contents aren't checked at install, 2026-12-24); its "a draft (an installed theme copied under a new ID)" goes.
- T-185: a theme's rows are keyed by a release, not by the theme, so the theme (ID, author, parent) and
  its releases are apart; a child's settings, reads and made-property shapes name its parent's
  parts and made properties instead of linking their rows, and "the database refuses to delete a
  part … still in use" holds only within a theme.
- T-201: the draft table's whole copy gives way to the draft above, and "A draft copies its
  theme's values as stored" to the publish keeping unchanged values as stored (but what the
  running release can't write, left out once listed, T-206).
- T-160: its "changed release" check refuses a changed released version, not a changed ID.

Before the first release others can install (T-160), Root and Dark change under their IDs and
versions as today (T-179).
From T-224: read that as under their IDs only. Their versions are worked out by each platform
release, so that each deploy can install the Root and Dark it ships by ID and version (T-181, to
come).

## Progress

- Next (2026-12-22): its storage, as T-180's Part 2 sets out (tables, the file's new keys shown
  to the owner first, the comparison that works a version out, a hash of the file in a fixed
  form). Nothing built yet; the plan is to write.
- 2026-12-26: built by T-224 and T-180: one ID and a version per release, author and parent never
  changing, a child working with the parent versions it names, Root's and Dark's versions worked
  out by the release command. Left, none needed for the MVP: the app working out a version when a
  theme is published, drafts as a JSON Patch, forks and a child's `^` range written by the app (all
  need the theme editor), and store accounts (T-160's store).
