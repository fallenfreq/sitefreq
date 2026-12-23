---
id: T-180
name: 'One safe theme import'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related:
    [
        T-159,
        T-160,
        T-163,
        T-177,
        T-179,
        T-181,
        T-185,
        T-190,
        T-196,
        T-201,
        T-204,
        T-206,
        T-213,
        T-214,
        T-215,
        T-216,
        T-221,
    ]
---

## Who it's for and the problem

The only way a theme gets into a database today is the reset seed, which replaces the whole
design. Installing a theme must add it whole or not at all, and never touch one already there.

## What it should do

Waits on T-206: once a site can install its own themes, a platform release can break them, so themes
must first say which platform version they were made on. From T-206: the install reads the theme's
`engines` (the only form, `>=X.Y.Z`) before anything else: a file that needs a newer platform is
refused, with a message saying to update first; one made before the last change to what themes can
use shows the warnings a build would give and installs once the admin confirms, keeping what this
release can still write; and a main theme must set every token that has no default. The checks are
written to check one piece at a time, as every build runs them too, so a build's warnings are the
install's. T-206 brings the safety check, which is never only a warning: nothing that loads from
elsewhere is written, so a build leaves such a setting out; install refuses the whole file.
Install also brings the check that a value fits its property by CSS's own definitions (css-tree),
with a sample of the right type in place of each read, checking each distinct property and value
once; every build runs it from then, and a value that doesn't fit is kept with its warning. Each
check goes through the build's per-piece checks (the pass in the stylesheet builder), so install
and every build agree.

The plan's "Complete-theme import: one transaction" (T-159), one import for the platform's
themes, a site's own and later downloads:

- An ID already installed is left as it is ("already installed"). A new one is checked whole
  (tokens, rules, its rules' classes on the vocabulary), then written as one batch: theme,
  tokens, rules and their classes (no order: T-185's fourth review, owner item 5). A failure leaves nothing. It arrives off, so
  its class may be one an installed theme already has (T-177).
- A theme's own selectors are checked as a site's are; the seed's looser path for its own rules
  is chosen by the caller, never by the file.
- After a lost answer, read by ID before trying again; a plain insert of the theme makes a second
  import of the same ID fail instead of writing into it.
- **Measure first:** in T-185's tables Root and Dark are 2,706 rows in 113 insert statements
  (measured in SQLite, T-185's "Not settled by the tables"; today's Root is about 1,700 writes).
  Check one batch of it on a throwaway live D1 database against Cloudflare's limits before
  building on it.
- Values are written through the one function that writes a value and its read rows (T-185's "A
  stored value"), as the seed does (T-190).
- A side's logical and physical names (`margin-top`, `margin-block-start`) count as one property
  for "made from parts or set plainly, never both" (T-185's Parts). The pairs live with the
  design system's property list, made from a source or checked both ways: CSS Logical Properties
  names them "logical property groups"; whether browser data lists them is to check.
- The words inside a value (units, functions, keywords, colour spaces) are checked here, not by
  database keys; an upgrade of css-tree or mdn-data checks the platform's own theme files again in
  the same change (T-185's "How they're built"). A site's stored values a newer release refuses
  are a warning, never a refusal, and a draft (an installed theme copied under a new ID) takes
  its values as stored (T-201's "New input is refused, a build warns").
- The checks run in an admin's browser (an install, a draft) or a command, never on the server,
  which can't afford them on the free plan; the server stores the rows through the design record,
  the database's own keys holding their structure (T-201). Who starts it for a site owner is
  stage 6 (T-163).
- Where a rule may set a property depends on whether its box holds blocks (T-185's Values,
  item 3): markers say it in the vocabulary; elements need the list made from the editor's node types,
  built here as T-185 says.
- A value that fits none of the theme file schema's forms (T-179) gives zod's bare "Invalid
  input". The message names the form meant, told by the key only it has (`unit`, `colorSpace`,
  `function`, `token`, `part`…), and gives that form's reason alone: "cqw isn't a unit a theme
  may use", as better-ajv-errors does for JSON Schema (owner, 2026-12-16).
- A property set outside its place is refused (T-185's Properties): the placing ones, margins
  included, only on a theme's own `::before`/`::after`. The loader accepts them anywhere today
  (T-190's review, item 8).
- A shadow size token (`--sf-shadow-sm` to `xl`) set to several shadows is refused, with a message
  saying a rule's `box-shadow` can stack them: the size classes draw one shadow from the token's
  parts, so a stacked one would draw nothing (T-190). Stacked size tokens are T-196's idea.

## Plan (draft, 2026-12-22; the owner's questions answered the same day)

Written overnight from the code as it is and from T-159, T-185, T-201, T-204 and T-206, then
reviewed twice by separate agents and revised each time ("Plan review", at the end). A fresh review
comes after the owner's answers, before any code.

### Where things stand

- Only the seed puts themes in a database: `loadThemeFile` writes one theme as one batch, in a
  database in memory, and the seed command sends the result to D1 as an SQL file through
  wrangler. Its own comment leaves an install with every check to this ticket. It reads the
  parent's parts before its batch, and a second load of an ID fails on the theme's key, with no
  "already installed" read. `themes.ts` also has `createTheme` (with the class made from the ID's
  first eight characters that T-159 warns about), `setThemeVersion` (which edits an installed
  release's version, against T-204) and `renameTheme`, none of them called.
- What a theme says it needs (`engines`) is stored, and read only for the advice after a
  rollback. Nothing refuses a theme made on a newer platform.
- The file's schema checks each name in two steps, its shape and then whether this release has
  it (T-206, Plan step 4); install and the editor refuse on either, a build reads stored rows by
  shape. The build reads only rows: nothing turns a file into the pieces it checks without a
  database, as `loadThemeFile` makes rows and writes them in one go, reading the parent first.
- The checks this ticket names:

    | Check                                          | Today                                                                                                                            |
    | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
    | Nothing loads from elsewhere                   | Built (T-206), in the one walk over a value; the file's check refuses it, every build never writes it                            |
    | A rule's classes are in the vocabulary         | Built: the file's names, and the database's key                                                                                  |
    | A value fits its property by CSS's definitions | Not built: the grammar is gathered (`themeValues.ts`), nothing matches a value against it                                        |
    | A property only where it may be set            | Not built: each property's place is in the design system (`place`: any rule, a box's own content, decorations), nothing reads it |
    | A box that holds blocks, for elements          | Markers say it (`holdsBlocks`); the list for elements isn't made                                                                 |
    | Made from parts or set plainly, never both     | Not built. mdn-data doesn't pair a side's logical and physical names: it names only their spec                                   |
    | A stacked shadow on a size token               | Allowed: the token is written whole, its pieces as `initial`, so the size classes draw nothing                                   |
    | A main theme sets every token with no default  | Not built. No token has a default yet, so today it's every token                                                                 |
    | Zod's bare "Invalid input"                     | Not built                                                                                                                        |

- **The seed's looser path for its own rules is gone.** Selectors aren't stored or read any
  more: the build makes each from the rule's shape (T-185). There's nothing for a caller to
  loosen, so the item goes.

### First, the order: T-204's storage before the install

T-204 (agreed 2026-12-19) changes this ticket ("What it changes"): what's installed is an ID and a
version; the same ID and version with other contents is refused; an earlier release's version is
checked against the file's; a theme's rows belong to a release, not the theme; and a child names
its parent's parts by name instead of linking their rows. Today's tables key a theme's rows by its
ID, hold one version an ID, and link a child's settings to its parent's part rows, which is why
`loadThemeFile` reads the parent first.

Built on today's tables, the install's identity check, its batch and its reading of the parent
would each be written twice. And T-181, next, installs this release's Root on the first admin
visit beside the Root that's on, which a key on the ID alone can't hold.

**Recommended:** T-180 in two parts, with T-204's storage between them as a ticket of its own:

1. **One reading of a theme, and the checks** (Part 1). No storage change, and every build gains
   the checks as warnings, so they're useful before any install exists.
2. **T-204's storage**: a theme apart from its releases, rows keyed by a release, a child reading
   its parent by name. Its tables reviewed as T-185's were. It also takes what the install needs
   from T-204: the file's new keys (the parent's versions, the author, a fork's "made from"; a
   change to the signed-off format, shown to the owner first, T-179), the comparison that works a
   version out (as `elm diff`), and how "the same contents" is known (a hash of the file in a fixed
   form, stored with the release, rather than reading Root's rows back to compare).
3. **The install** (Part 3), on those tables. Then T-181.

### Part 1: the checks, in every build, one ticket each

Every build's pass gains the checks, as warnings, so they're useful before any install exists and
the install later reads the same findings; in a build, T-206's rule decides each outcome (kept if
Sitefreq can still write it). No storage change and no install code: how the install reads a file
is Part 3's. Two reviews of Part 1 as one plan each found foundational problems, two of them in
my own revisions, because each check has its own unsettled question. So each is a ticket of its
own, planned and reviewed alone, smallest first:

1. T-213: the safety limit, at the database edge and on a file's raw JSON.
2. T-214: T-185's limits, a theme three levels deep among them.
3. T-215: a main theme's missing token values, as advice.
4. T-216: each property a theme sets checked against what's known about it (where it may be set,
   its pair, which values fit), with the release record keeping those facts; four tickets merged
   (owner, 2026-12-22).
5. A stacked shadow on a size token: already decided (2026-12-17, T-190's review item 4), the
   install refuses it; stacking is T-196's idea. Not a ticket of its own.
6. T-221: "Invalid input" names the form meant.

Root and Dark must still build with no warnings; a check they trip is a fault in them, fixed in
their files in the same change. The file's check is both steps, always, as today; reading an
older file by shape alone has no caller until the install, so it's Part 3's.

### Part 3: the install

What it does, in this order:

1. **Made on a newer platform**: refused before anything else, with T-206's message ("This theme
   needs Sitefreq 1.9 or later. Update the platform, then install it."). Read from the file's
   JSON before its schema, as a newer file may hold keys this release doesn't know, which the
   schema refuses before it reaches `engines`.
2. **Already there**: the same ID and version installed with the same contents is "already
   installed", and nothing is written. The same ID and version with other contents is refused.
   Earlier releases of the ID installed: T-204's "A theme file's version is checked too".
3. **Its parent**: a child installs only when a release of its parent in the child's range is
   installed, and is checked against the newest such release, on or off, as the value check needs
   its parent's part types and "never both" runs across a theme and its children (T-159:
   "validate all data and references"). An install-time check only: builds still check a child
   against its parent's release that's on (T-204), and opening a theme doesn't check it against its
   parent (T-206).
4. **The whole file read once** (Part 1). A theme made on or after the last change to what themes
   can use is refused on any finding but a deprecated name: it's a broken file. One made before
   it shows the findings a build would give, and installs once the admin confirms. It's stored
   whole, as an installed release is never edited (T-204); what can't be written is left out by
   each build, as for themes already installed. Something that would load from elsewhere refuses
   the file whatever its version (T-206). A name no release has had can't be stored, as the
   database's copy holds only names a release has had (T-206): its key refuses the batch, and the
   install turns that into a message naming it (the browser knows only this release's names).
5. **Stored as one design save** (T-201's "How a design save is guarded"): the batch starts with
   the design record, then a plain insert of the release (no upsert, no ignore), then its rows,
   values through the one function that writes them (T-185). Any failure leaves nothing. It
   arrives off, so no stylesheet is built (an off theme writes nothing).
6. **After a lost answer**, read by ID and version before trying again; a second install of the
   same release fails on the key, never writes into it.

- **Layers, as T-201's "Where it runs is the caller's choice"**: one plain function checks a file
  and makes its rows, in an admin's browser or a command; two callers store them. The admin's call
  on the design's router stores them through the design record, guarded by its trigger and the
  stamp, the database's keys holding their structure; the server can't afford the checks on the
  free plan. The seed's SQL file stores them through wrangler, as today: no tab saved it, so it
  stores no tab and no stamp, and the next admin visit rebuilds. `loadThemeFile`, `createTheme`,
  `setThemeVersion` and `renameTheme` go, so there's one way to create a theme.
- **Open editor tabs**: an install is a design save, so it raises the design's version, and every
  other tab's next design save is refused and asks to reload, though an off theme changes nothing
  they show. T-181's install after each deploy does the same. An accepted cost: installs are rare,
  and it keeps one rule for every design save.
- **Who starts it for a site owner** stays stage 6 (T-163); T-181 is its next caller.

**To settle in Part 3** (review 3), on T-204's tables, before its plan review:

- **The one reading.** The install's check is the build's own: one plain function makes a
  file's rows, with no database, and they go through `themePieces` and the pass in memory. The
  database's read and the file's must share one join in plain code (`readThemeRows` selecting
  plain table rows), or it's a second reading and invites casts. The function reports findings
  in the pass's form, never throws: a read of a part the theme lacks, `makes` with no maker and
  the same rule shape twice can't become rows, so they refuse the file whatever its version, as
  the safety checks do. The seed's load moves onto it.
- **The pass's results for an install**: every finding, not the build's capped summary, and a
  stop (a main theme with no class, CSS over 1 MB) as a refusal with its message. Findings that
  come from a piece of the installed parent being left out don't count against the child.
- **Reading a release that's off**: the parent's newest release in range and the release the
  version check compares with aren't sent today (the rebuild sends only themes that are on). One
  read returns a release's rows and its hash; measured with the install, and covered by the
  owner's acceptance of going over 10 ms only once measured and told.
- **Names with no key**: decorations and the words in a value (units, colour spaces, functions,
  part types, composite parts) have no database key, so an older file's made-up one is stored
  and handled by each build, as for any installed theme. A missing keyed name fails the batch with
  SQLite's bare "FOREIGN KEY constraint failed", so naming it takes a read of which of the file's
  names the copy lacks.
- **The version check** is T-204's ("A theme file's version is checked too"). Tests: the same ID
  and version with other contents, a version claiming a smaller change, a skipped release (2.3.0
  then 2.5.0), a file older than an installed release. Installing out of order (2.5.0 after
  2.6.0) is compared downward only, so it can leave a gap; only files moved by hand can do it:
  an accepted limit, or a second comparison with the release above.
- **Reading an older file by shape alone**: today's file check is both steps, and there's no
  shape-only reading of a whole file yet (T-206 built neither).
- **A draft's publish** (T-204) checks only what the draft changed, so the caller says which
  pieces are new input, never the file. A release published keeping unsupported values (T-206)
  carries the running platform's `engines`, so the same file installed on another site would be
  refused whole: a conflict between agreed tickets for the owner when releases can travel (the
  store, T-160).

**Measure first** (a throwaway D1 database on the account, with the owner's go-ahead): Root's
install as one batch. The rows and statements, the writes Cloudflare counts (T-204's "Costs"), the
time, and the Worker's CPU to read the request and make the statements (sending the design to
rebuild from took 83 ms against the free plan's 10). The request has a size limit. If one batch
doesn't fit D1's limits, the file is refused with a message; a theme is never split across batches
(T-159).

### Steps

1. Part 1: T-213, T-214, T-215, T-216 and T-221, each planned, reviewed and built in turn.
2. A ticket for T-204's storage; its plan and review.
3. The measurement (go-ahead).
4. Part 3's plan, from "To settle in Part 3", and its review; then Part 3, with tests: a repeat
   of the same release, a lost answer, a late failure leaving nothing, a newer platform refused, a
   child without its parent refused, an older theme's findings, the version cases, and the seed
   through the same function.
5. Install's refusals in `docs/errors.md`'s terms; the authors' doc T-204 asks for.

### For the owner

1. **The order**: T-204's storage between Part 1 and the install (recommended above). Agreed by
   the owner, 2026-12-22.
2. **A file's version against earlier releases**: T-204 says the file's version must be the one
   worked out from the earlier release installed. A site with 2.3.0 installing 2.5.0 would then
   be refused, as 2.3.0 works out to 2.4.0. Recommended: compare with the newest installed release
   below the file's version, and require at least the level of change the comparison finds, not
   the exact number. A file older than what's installed is compared with the newest release below
   it the same way. A change to T-204's agreed text. Agreed by the owner, 2026-12-22, and written
   into T-204.
3. **CPU on the free plan**: if the install's request measures over 10 ms, accept it as T-201
   accepted the 83 ms rebuild send (an admin's act, rare), or not. Accepted by the owner,
   2026-12-22: measured first; if Cloudflare refuses one, the admin is told, and a theme is never
   split.
4. Each check's outcome in a build (the table): not a question. It's T-206's agreed rule (kept if
   Sitefreq can still write it) applied to each check; only the value check's outcome was written
   before.
5. A change to the editor's node types can make a platform major, and so a spec major, as T-206
   ties them (Part 1, the release record):
   not a question. It follows from T-206's agreed rule that a file made after the last change to
   what themes can use is refused on any finding, and from the elements' list being made from the
   editor's node types (T-185).

### Plan review

A separate agent reviewed the first draft against the original tickets and the code (2026-12-22).
Taken: "never both" restored as T-185 has it (the draft had only its side pairing); a child needs
its parent installed (the draft said not, but the checks need the parent); the one reading of a
file, as the file's check refuses what an older theme names and the build reads only rows; places
and the holds-blocks list in the release record; the validator's part of T-185's item; the stacked
shadow kept, as it's written whole; the unused theme functions removed; the two ways of storing
and the open tabs' reload stated; the "same contents" hash left to T-204's storage. Raised for the
owner: a file's version against earlier releases (2), and the CPU (3).

A second review of that revision (2026-12-22). Taken: the one reading is the row-making function
and the build's own reading, not a second reader of files; the file's schema keeps both steps as
T-206 agreed (the revision had moved the release's names out of it, reversing that); `engines`
read before the schema; the parent checked against its newest release in range, at install only;
a name no release has had refused by the database's key with a message, as only the database
knows them all; T-204's file keys and version comparison put in the storage ticket; the release
record's narrowing worked out by the release command, for markers too. Raised for the owner: the
editor's node types and platform majors (5).

A third review, of the revision with the owner's answers (2026-12-22,
`~/cfp-stack-parked/t180-review/review-3-plan-2026-12-22.md`). Its main claims about the code were
checked and hold. Taken: Part 1 is the checks in every build only, and the install's reading of a
file moves to Part 3, as a reader built now would be rebuilt by T-204 and has open points (what
can't become rows, one join, the pass's results); the agreed checks the plan missed (types that
match, the safety limit, T-185's limits); the validator told, not reading the list; the logical
pairs and the checks in the release record; a narrowing outside the design system leaving its
version alone; a marker coming to hold blocks refused; Part 1's release raising the last change;
the install's open points listed in "To settle in Part 3", with the conflict over a published
release's `engines` for the owner then.

A fourth review, of Part 1 alone (2026-12-22,
`~/cfp-stack-parked/t180-review/review-4-part1-2026-12-22.md`), found four foundational problems:
no type to sample for a spec part, the safety limit placed where it can't run, no way for the
release command to see a new check, and an exception to T-206's version rule I'd added unflagged.
As the reviews kept finding foundational problems, Part 1 is split into a ticket per check
(above), and the exception is dropped: T-206's rule stands.

## Plan for Part 3 (draft 1, 2026-12-23)

Written overnight from "Part 3: the install" and "To settle in Part 3" above, on T-224's tables and
code as they are on `overnight-2026-12-23/t224-wip` (built, not yet reviewed or live, so a change
there moves this plan with it). Planning only. Reviewed once by a separate agent, and revised
("Review of draft 1", at the end).

### Where things stand

- **T-224 has done most of "The one reading".** `themeRowsOf` makes a release's rows from a file
  with no database, in the plain-rows shape `readThemeRows` reads from the database, and both go
  through `themePieces` and the pass. `themeReleaseOf` makes the rows, the pieces and the file hash
  (`themeFileHash`: SHA-256 of the file made from the rows) in one go; `themeInterfaceOf` and
  `releaseLevel` work out what a change of version must be. What's left: `themeRowsOf` _throws_
  on what can't become rows (a setting or read of a part the theme lacks, `makes` in a main theme
  that doesn't make the property, a shape twice), and stops at the first.
- **`loadThemeFile` is the only writer**: the seed (in a database in memory, which `seed.mjs` then
  copies into an SQL file with its own design-record update), the e2e setup's test theme, and the
  tests' fixtures, some of them made to have findings. Its batch is the theme row with
  `onConflictDoNothing`, a plain insert of the release, then the release's rows through
  `insertsOf`, which splits by D1's 100 bound values, not by its 100 KB a statement. Its checks
  are the file's schema and the database's keys. `createTheme`, `setThemeVersion` and
  `renameTheme` are gone. The e2e test theme and several fixtures state `>=1.0.0`.
- **Nothing routes a theme into a site.** The design's router has the rebuild's three calls, each
  design save carrying `madeFromVersion`, `savedFrom` and the build's `stamp`, and refusing a page
  of an older release (`refuseAnOlderRelease`), guarded by the design record's trigger (T-201's
  "How a design save is guarded").
- **The pass gives only the capped summary.** `buildStylesheet` keeps every finding inside and
  returns `warningsOf` of them: three pieces a warning, 64 KB in all. Its stops are `BuildStop`'s:
  `mainThemeDamaged` and `tooLarge`, both about the first theme in its list.
- **A finding doesn't say when another theme caused it.** A read of a part that was left out is
  told apart only in the text ("…, which is left out" against "…, which X hasn't"); a rule joining
  a made property whose formula was left out shares one message with one nobody makes ("Neither it
  nor a parent that's on makes X, or its formula is left out"); a made property no rule joins is
  found against the themes built on it that are on ("No rule of this theme, or of a theme built on
  it that's on, makes X…"); and a child whose parent is left out whole is only named in the
  parent's finding, with none of its own.
- **The file's schema is both steps, always.** A name's release check is a refinement, and the
  value walk refuses every finding but a deprecated name, so a file naming something this release
  hasn't gives no data at all. There's no reading by shape alone.
- **A stacked shadow on a size token isn't checked anywhere.** Part 1's item 5 left its refusal to
  the install; nothing refuses or warns of it. Root and Dark don't stack one.
- **The rebuild reads only releases that are on**; nothing sends a release that's off.
- **Not measured**: Steps, item 3 is still to do. From the files, Root is about 2,650 rows and
  Dark 45, about 175 and 6 inserts at 100 bound values each (counted from the files, not from rows
  written). D1's limits (checked 2026-12-23, developers.cloudflare.com/d1/platform/limits): a
  batch counts as one query against 50 a request on the free plan; each statement in it is at
  most 100 KB with at most 100 bound values; 30 seconds for the whole batch.
- **Versions on the branch**: Sitefreq 3.0.0, the last change for themes 3.0.0; Root and Dark
  state `>=3.0.0`.

### What it does, in order

The work runs in the order each step's inputs exist. All of it but the two calls is plain code,
run in an admin's browser or a command. The refusals keep the agreed order (Part 3, 1 to 6) but
one: "already there" needs the file hash, which needs the rows, which need the schema, so a file
this release's schema refuses is refused even when its ID and version are installed ("For the
owner", 2).

1. **Made on a newer platform** (1): `engines` read from the raw JSON alone, before the schema, as
   the rollback advice reads it (`semver.minVersion` of the range, one function for both). Newer
   than this platform: refused with T-206's message. Unreadable: on to the schema, which says why.
2. **The file read whole**: the schema, both steps, as today. A file made on or after the last
   change for themes that fails it is a broken file. A file made before it goes to "An older file"
   (below). A file naming itself as its parent is refused here (the table's key would take it).
3. **Its rows and hash**: `themeReleaseOf`. What can't become rows is now reported, not thrown:
   every case, each in the pass's words (its theme, the piece, why), and no rows when there's any.
   They refuse the file whatever its version, as T-224 and "The one reading" agree.
4. **What's installed**: one admin read (below) gives the design's version (read first, as the
   rebuild's read does), the collapse widths, the theme's author if it's installed, its installed
   releases' versions and file hashes, the parent's name if any release of it is installed, and
   the rows and hash of up to two releases that may be off: the newest of the theme below the
   file's version, and the parent's newest in the child's range.
5. **Already there** (2): the same version with the same hash is "already installed", and nothing
   is written. The same version with another hash is refused. An author other than the installed
   theme's is refused, one of them having none included (T-224's item 1, agreed): giving a site's
   own theme an author is its first release's, not an install's. Then T-204's version check
   against the newest release below: `releaseLevel` of the two, and the file's rise
   (`semver.diff`) must be at least that level. None below: nothing to compare.
6. **Its parent** (3): no release of the parent in the child's range installed: refused, naming
   the parent (its ID when none of its releases is installed) and the range. A parent release that
   has a parent of its own is refused: themes are two levels deep (T-185), and T-214's finding for
   it fires only when the grandparent is in the pass. Else the child is checked against that
   newest release, on or off.
7. **The checks** (4): the pass, run over the theme alone (a main theme, first) or its parent's
   release then it (a child), with the site's collapse widths, giving every finding. Only the
   file's own findings count, but for a child: the parent left out whole, or a stop (both about
   the first theme), refuses it, saying it's the parent's release that can't be built and why. A
   stop for a main theme is a refusal with its message. A finding that depends on themes outside
   the pass (a made property only a theme built on it joins) doesn't count ("For the owner", 3).
8. **The decision** (4): a file made on or after the last change is refused on any finding but a
   deprecated name, advice included (a main theme's missing token values, T-215: T-206 makes it an
   install check). What would load from elsewhere refuses any file.
9. **Stored as one design save** (5): one admin call, its batch the design record's update first,
   then the theme row, ignoring a repeat as `loadThemeFile` does (its author was checked at the
   version the trigger holds the save to), a plain insert of the release with its hash, then its
   rows. A failure stores nothing. D1 refusing the batch for its limits is turned into a message
   that the theme is too large to install; it's never split (T-159). The measurement says whether
   the inserts must also split by bytes, as `seed.mjs`'s do. It arrives off: no stylesheet, and
   the stored one's stamp stays, so nothing rebuilds; a stored stop is due again, as after any
   design save (one more send of the design).
10. **After a lost answer** (6): read again (4); the release there with the same hash is
    installed. A retry is a new save from the version just read, which the trigger takes only if
    nothing else saved.

**An older file** (one made before the last change), when the owner agrees to build it now
("For the owner", 1): read by shape alone (below), then 3 to 7. A name no release has had can't
be stored, so the read (4) also says which of the file's keyed names this release hasn't the
database's copy holds, and the rest are refused by name. The admin sees the findings and confirms
before 9.

### The layers and callers

As T-201's "Where it runs is the caller's choice" has them:

1. **Checking** (plain code): a function for the file alone (1 to 3), then one with what's
   installed (5 to 8), giving one of: refused (each reason), already installed, to confirm (an
   older file's findings), or ready (the rows and hash). Two halves, as the read sits between
   them. It lives beside the builder and is loaded only where an install runs; the package export
   for the browser comes with its first browser caller, T-181.
2. **Reading** (domain code, behind an admin call on the design's router): 4, from
   `readThemeRows`, so a release that's off is read as one that's on.
3. **Storing** (domain code, behind an admin call): 9, the one way a release is written. Its
   input is checked with schemas made from the tables (`drizzle-orm/zod`, as the pages and tags
   routers do), with no `release_id` on the rows that carry one: the server gives them the
   release's, so a part, rule or setting can't be sent onto another release. The stamp is the
   server's (the checks ran on this release's code).
4. **Callers**: the seed runs 1 and 2 and stores through 3's domain function on its database in
   memory, with no tab, before `seed.mjs` copies the rows (Steps, item 4: the seed through the
   same function); the e2e setup's test theme likewise, stating `>=` the last change. The tests'
   fixtures that are meant to have findings are stored through 3's function alone. T-181 is the
   browser's first caller, on the first admin visit after a deploy. Who starts it for a site owner
   stays stage 6 (T-163). `loadThemeFile` goes.

The server checks what T-201 lists ("What the server checks"): the admin, the trigger and the
stamp, the database's keys, and a size limit, here on the request (T-201's is on the stylesheet,
which an install doesn't send), set from the measurement. Reading the input through its schemas
costs CPU too, so the measurement goes through them.

### The points to settle, settled

- **The one reading**: done by T-224, but for reporting in place of throwing (3). The seed's load
  moves onto it (Layers, 4).
- **The pass's results for an install**: the pass becomes a function of its own giving the CSS,
  the token list and every finding; `buildStylesheet` is it, with `warningsOf` of the findings, so
  the rebuild doesn't change. A stop stays `BuildStop`, which the install turns into a refusal.
  "Findings from a piece of the parent being left out don't count": the pass knows where it
  happens (a read of a part it left out; a made property whose formula it left out), so there the
  finding names the theme whose piece went, and the install leaves such findings out. The two
  made-property cases get their own messages. The parent left out whole is never one of these
  (7). Needed only when the parent's release has findings, which one made since the last change
  can't (but deprecated names); the seed and T-181 check Dark against the Root they've just
  installed. So only a child from outside meets it, and it's built with the first install of an
  outside file (T-160 or T-163), whether or not that file is older.
- **Reading a release that's off**: one admin read (4). The newest release below, for the version
  check, is read whole, as `releaseLevel` takes the interface made from its pieces; it's rare
  enough to cost what Root's rows cost (T-201's rebuild send of all the design was 83 ms), within
  the owner's acceptance of over 10 ms once measured and told.
- **Names with no key**: a file made since the last change has none, as the schema refuses any
  name this release hasn't. For an older file, the names to look up come from the rows' columns
  that point at the names tables, found from the schema's keys (as `seed.mjs` finds its order),
  not a typed list. A bare "FOREIGN KEY constraint failed" is then only a bug.
- **The version check**: `releaseLevel` as T-224 built it; the cases T-180 lists are the tests.
  Installing out of order (2.5.0 after 2.6.0) compares downward only, recommended as an accepted
  limit ("For the owner", 4).
- **Reading an older file by shape alone**: the schema built from one definition with its
  release step switchable (a name's release check, and the value walk's refusals of what a build
  only keeps or leaves out), so there's one schema and a reading of it; the safety limit and what
  loads from elsewhere stay refused. The published schema is unchanged. A file in a form today's
  format no longer has (a child's parent as a string, before 3.0.0) fails by shape and is refused
  with the schema's message, never converted, as with the editor's one written form.
- **A draft's publish** isn't the install's caller in this part. The checking function takes what
  it checks, so a publish later says which pieces are new input. The conflict over a published
  release's `engines` stays for T-160, when releases travel.
- **A stacked shadow on a size token** (Part 1, item 5): a check in the pass, as each of Part 1's
  is, kept with its warning in a build (it's written whole), and so refused by install for a file
  made since the last change. Its message says a rule's `box-shadow` can stack shadows, as "What
  it should do" asks ("For the owner", 5).

### Checks

As Steps, item 4, through the functions a person's install uses:

- A repeat of the same release: "already installed", nothing written. The same version with other
  contents refused, and another author, or one where the installed theme has none.
- A lost answer: the read after it finds the release; a retry from the old version is refused by
  the trigger, never written twice.
- A late failure (a key failing in the last insert) leaves nothing, the design's version included.
- A newer platform refused before the schema, a file with keys this release doesn't know among them.
- A child without its parent in range refused; a child checked against its parent's newest
  release in range while an older one is on; a parent with a parent refused; a theme naming
  itself as its parent refused; a parent that can't be built refusing its child with its reason.
- The version cases: a smaller change claimed; a skipped release (2.3.0 then 2.5.0); a file older
  than an installed release.
- What can't become rows, each case refused with all of them listed.
- A stop refused with its message; a finding refused for a file made since the last change; a
  deprecated name taken; a main theme whose made property only a child joins taken.
- The stacked size shadow: a build's warning, the install's refusal.
- The seed and the e2e theme through the same function, and Root and Dark built byte for byte as
  before.
- A page from an older release refused; an install leaving the stored stylesheet's stamp; rows
  sent with another release's id stored under the new release.
- An older file, if built: its findings to confirm; a name no release has had refused by name. A
  child's finding from its parent's left-out piece left out, when that's built.

### Accepted limits

- The file hash is worked out in the admin's browser and stored as sent: the server can't afford
  to work it out again, and admins are trusted (T-201's "Who may store a stylesheet").
- A class, read or join row sent by hand could point at another release's rule or setting, which
  the check of what the tables store looks for ("For the owner", 6).
- Installing a theme is one save; a parent and child are two, so a child refused after its parent
  leaves the parent installed, off (T-159's "Complete-theme import: one transaction": each theme
  on its own).
- Every open editor tab's next design save asks to reload after an install (above).
- Until stage 6 (T-163) and the store (T-160), only the seed and T-181 install, both the
  platform's own files.

### For the owner

1. **An older file's install now, or with its first caller.** Nothing can bring an older file
   before the store (T-160) or a site owner's upload (T-163): the seed and T-181 install only the
   platform's own files, always made on the running release. (A child made before 3.0.0 fails by
   shape anyway, its parent being a string then; a main theme of 2.0.0, Root's included, still
   reads by shape.) Building it now adds a second reading of the schema and the names lookup with
   only tests to call them. Recommended: a ticket of its own before T-160 or T-163's first install
   of an outside file, with the parent's mark (above), and until then an older file is refused
   with a message saying installing one comes later. T-180 and T-206 agree what it does; this is
   only when it's built, but it changes Steps, item 4's "an older theme's findings".
2. **"Already there" after the schema.** The agreed order puts it second; it can't come before
   the file is read, as the hash is of the rows. So an installed release whose file this release
   refuses (a name removed since) is refused, not "already installed". Recommended: accept it, as
   the refusal says what's wrong with the file. Answering "already installed" by ID and version
   alone would need no hash, but would let other contents through as the same release.
3. **A finding that depends on themes outside the pass.** A main theme whose made property only
   its children's rules join gets "…styles nothing" when checked alone, which would refuse a
   valid theme (Root isn't affected: its own rules join each of its made properties).
   Recommended: that finding doesn't count at install, as which themes are built on it isn't the
   file's to know; every build still gives it.
4. **Out-of-order installs compared downward only.** A hand-moved file installed below an existing
   release could claim a version the release above doesn't fit. Recommended: an accepted limit, as
   it can't come from a released theme and every build still reports what a child misses.
5. **The stacked size shadow takes something away**: it refuses at install what 3.0.0's builds
   take silently, so by T-206's rule the last change for themes rises, as Part 1's checks did for
   2.0.0, and the release command can't see a new check (it compares names, grammar, defaults,
   places and the format's hash). Recommended: add the check to T-224's 3.0.0, which is unpushed
   and already raises the last change, so no further major is made for it. That widens T-224: the
   check is planned and reviewed before T-224's push. Otherwise Part 3's release is a major,
   raised by hand.
6. **Rows pointing outside their release.** With the server giving rows their release (Layers,
   3), a class, read or join row sent by hand can still name another release's rule or setting,
   which would edit that release. Recommended: a fifth server check, cheap as it's a lookup of
   each such row's rule or setting among the sent ones, so a release is never edited whoever
   sends it. Otherwise it's accepted as T-201 accepts a stylesheet sent by hand.
7. **New names** (each the owner's to approve): for the pass with every finding,
   `stylesheetPass`; the finding's mark of the theme whose left-out piece caused it,
   `causedByThemeId`; the checking halves, `prepareThemeInstall` and `decideThemeInstall`, in
   `themeInstall.ts`; the read and store, `readInstallInput` and `storeThemeRelease`, called as
   `siteDesign.installInput` and `siteDesign.installTheme`; and, if 1 builds it now, the
   shape-only schema, `themeFileByShape`.

### Order

1. The measurement (Steps, item 3; the owner's go-ahead, a throwaway D1 database): Root's install
   as one batch, through the store's real input schemas, its writes, time, and the Worker's CPU
   for the read and the store, and the request's size.
2. The plain code: reporting what can't become rows, the pass with every finding, the stacked
   size shadow (before T-224's push, if 5 agrees), and the checking halves.
3. The read, the store and their calls; the seed, the e2e setup and the fixtures onto them;
   `loadThemeFile` goes.
4. Install's refusals in `docs/errors.md`'s terms, and `docs/themes.md`; the authors' doc T-204
   asks for.
5. The older file and the parent's mark, now or as their own ticket (1).

Then a plan review by a separate agent, then T-181.

### Review of draft 1

A separate agent reviewed this draft against the tickets and the code (2026-12-23). Its claims
about the code were checked and hold. Taken: a parent with a parent, a parent left out whole and a
theme naming itself as its parent refused (the draft let a child through unchecked); a finding
depending on themes outside the pass raised (3); the refusal order's change stated (2); the
server giving rows their release; the request's own size limit and the input schemas measured;
the seed's and the fixtures' ways of storing settled; the e2e theme's `engines`; the author with
none; D1's limit errors; a missing parent named by ID; a stop raised by the parent; the stacked
shadow's message and T-224's widening; a stored stop due again after an install; the parent's
mark tied to the first outside install, not the older file; an untrue claim about older files'
shape; two citations in the wrong form.

## Progress

- Part 1 done and pushed, 2026-12-22: T-213 to T-216 and T-221, released as 2.0.0. Next, Part 2:
  T-204's storage, its plan built from T-204's "What it should do" and Part 2 above, reviewed by
  a separate agent before the owner sees it.
