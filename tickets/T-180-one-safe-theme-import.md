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
        T-224,
        T-227,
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
use is refused for now, with a message saying installing one comes later (T-227, owner,
2026-12-23); and a main theme must set every token that has no default. The checks are
written to check one piece at a time, as every build runs them too, so a build's warnings are the
install's. The install refuses only what's broken or unsafe; a tidiness finding, such as a made
property that styles nothing, is a warning at install and every build, and flagged at release
(owner, 2026-12-24). T-206 brings the safety check, which is never only a warning: nothing that loads from
elsewhere is written, so a build leaves such a setting out; install refuses the whole file.
Install also brings the check that a value fits its property by CSS's own definitions (css-tree),
with a sample of the right type in place of each read, checking each distinct property and value
once; every build runs it from then, and a value that doesn't fit is kept with its warning. Each
check goes through the build's per-piece checks (the pass in the stylesheet builder), so install
and every build agree.

The plan's "Complete-theme import: one transaction" (T-159), one import for the platform's
themes, a site's own and later downloads:

- An ID and version already installed is left as it is ("already installed", owner, 2026-12-24). A new one is checked whole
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
version; the same ID and version is already installed (owner, 2026-12-24); an earlier release's version is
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
older file has no caller until an outside file is installed, so it's T-227's (owner, 2026-12-23).

### Part 3: the install

What it does, in this order:

1. **Made on a newer platform**: refused before anything else, with T-206's message ("This theme
   needs Sitefreq 1.9 or later. Update the platform, then install it."). Read from the file's
   JSON before its schema, as a newer file may hold keys this release doesn't know, which the
   schema refuses before it reaches `engines`.
2. **Already there**: the same ID and version installed is "already installed", and nothing is
   written, by ID and version alone: the release refuses a republished version (T-204, owner,
   2026-12-24).
   Earlier releases of the ID installed: T-204's "A theme file's version is checked too".
3. **Its parent**: a child installs only when a release of its parent in the child's range is
   installed, and is checked against the newest such release, on or off, as the value check needs
   its parent's part types and "never both" runs across a theme and its children (T-159:
   "validate all data and references"). An install-time check only: builds still check a child
   against its parent's release that's on (T-204), and opening a theme doesn't check it against its
   parent (T-206).
4. **The whole file read once** (Part 1). A theme made on or after the last change to what themes
   can use is refused on any finding that's broken or unsafe; a tidiness finding is a warning
   (owner, 2026-12-24). One made before it is refused for now, saying installing one comes later
   (T-227, owner, 2026-12-23). It's stored whole, as an installed release is never edited (T-204).
   Something that would load from elsewhere refuses the file whatever its version (T-206).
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
- **Names with no key**: an older file's names are T-227's; a file made since the last change
  names only this release's names, as its schema refuses any other.
- **The version check** is T-204's ("A theme file's version is checked too"). Tests: a version
  claiming a smaller change, a skipped release (2.3.0 then 2.5.0), a file older than an installed
  release. Installing out of order (2.5.0 after 2.6.0) is compared downward only, so it can leave
  a gap; only files moved by hand can do it: an accepted limit (owner, 2026-12-24).
- **Reading an older file**: T-227's (owner, 2026-12-23).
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
   child without its parent refused, an older file refused (T-227), the version cases, and the seed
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
   what themes can use is refused on any finding (since narrowed to what's broken or unsafe, owner,
   2026-12-24), and from the elements' list being made from the editor's node types (T-185).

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

## Plan for Part 3 (draft 2, 2026-12-24)

Draft 1 (2026-12-23) revised with the owner's answers to its questions (2026-12-24, "The owner's
answers", at the end). On T-224's tables and code as they are on `overnight-2026-12-23/t224-wip`
(built, not yet reviewed or live, so a change there moves this plan with it). Planning only.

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
  `mainThemeDamaged`, about the first theme in its list, and `tooLarge`, about the whole
  stylesheet.
- **A finding doesn't say whether it protects the site.** Each has an outcome (kept, deprecated,
  left out, never written, advice) and its words. "Kept" holds both kinds: a value a browser drops,
  and a made property that styles nothing.
- **A finding doesn't say when another theme caused it**: a read of a part that was left out, and a
  rule joining a made property whose formula was left out, are told apart only in the words, and a
  child whose parent is left out whole is only named in the parent's finding.
- **Nothing reads a file by its format.** The file's schema is both steps (shape, then this
  release's names), always, and the only check of a file's age is `engines` for a newer platform.
- **A stacked shadow on a size token isn't checked anywhere.** Part 1's item 5 left its refusal to
  the install; nothing refuses or warns of it. Root and Dark don't stack one.
- **The rebuild reads only releases that are on**; nothing sends a release that's off.
- **The release command can't see a new check.** It raises the last change for themes only for a
  take-away it can see or is told of: a name removed, a stricter place, `--grammar takes-away` or
  `--format takes-away`.
- **Not measured**: Steps, item 3 is still to do. From the files, Root is about 2,650 rows and
  Dark 45, about 175 and 6 inserts at 100 bound values each (counted from the files, not from rows
  written). D1's limits (checked 2026-12-23, developers.cloudflare.com/d1/platform/limits): a
  batch counts as one query against 50 a request on the free plan; each statement in it is at
  most 100 KB with at most 100 bound values; 30 seconds for the whole batch.
- **Versions on the branch**: Sitefreq 3.0.0, the last change for themes 3.0.0; Root and Dark
  state `>=3.0.0`.
- **Libraries for the format list** (checked on npm, 2026-12-24): verzod 0.5.1 needs zod 3 (its
  peer is `^3.22`), and this repo is on zod 4. No package is named json-up.

### What it does, in order

The agreed order (Part 3, 1 to 6), each step's inputs read when it needs them. All of it but the
calls is plain code, run in an admin's browser or a command. One change: the agreed step 2 holds
the version check too, which needs the file's interface, so that half comes after the rows (5);
"already installed" stays second.

1. **Made on a newer platform** (1): `engines` read from the raw JSON alone, before the schema, as
   the rollback advice reads it (`semver.minVersion` of the range, one function for both). Newer
   than this platform: refused with T-206's message. Else it picks the file's entry in the format
   list (below). Unreadable: today's entry, whose schema says why.
2. **Already installed** (2): the file's ID and version read from the raw JSON through the parts
   for them of the entry 1 picked, not a second definition; a file older than every entry has
   none, so goes on to 3. The installed read (Layers, 2) for that ID: the same version installed
   is "already installed", and nothing is written, whatever the file holds now, as a published
   version's contents never change (T-204). Its message says a changed file needs a new version,
   as an author installing an edited file by hand would otherwise see nothing happen.
   Unreadable: on, and the schema says why.
3. **Today's form**: the format list (below) brings the file to today's form; every step after
   this sees today's form only. Part 3's list holds today's format alone, so a file made before
   the last change for themes is refused: "This theme was made on Sitefreq 2.4, before the last
   change to what themes can use (3.0). Installing such a theme comes later." (T-227). A file that
   fails today's schema is broken and refused with the schema's messages (T-221). A file naming
   itself as its parent is refused (the table's key would take it).
4. **Its rows and hash**: `themeReleaseOf`. What can't become rows is reported, not thrown: every
   case, each in the pass's words (its theme, the piece, why), and no rows when there's any. Each
   refuses the file, as T-224 and "The one reading" agree.
5. **Author and version** (2), from the installed read: an author other than the installed
   theme's is refused, one of them having none included (T-224's item 1, agreed): giving a site's
   own theme an author is its first release's, not an install's. Then T-204's version check
   against the newest installed release below the file's version, its rows read (the rows read,
   Layers, 2) and its stored file hash from the installed read: `releaseLevel` of the two, and
   the file's rise (`semver.diff`) must be at least that level. None below: nothing to compare.
6. **Its parent** (3): the installed read for the parent's ID. No release of it in the child's
   range: refused, naming the parent (its ID when none of its releases is installed) and the
   range. The newest such release built on a theme of its own, or the file gaining a parent while
   children of its theme are installed: refused ("For the owner", 1). Else
   that release's rows are read, on or off.
7. **The checks** (4): the pass, run over the theme alone (a main theme, first) or its parent's
   release then it (a child), with the site's collapse widths, giving every finding. Only the
   file's own findings count, but for a child: the parent's class unreadable (`mainThemeDamaged`,
   about the first theme) refuses it, saying it's the parent's release that can't be built and
   why. (The parent can't be left out whole here: it's first, and one built on a theme is refused
   at 6.) `tooLarge` refuses the theme, saying the stylesheet with it is too large. A theme with
   no `class` is refused with a message naming `class`, not the build's words.
8. **The decision** (4), by the owner's rule: the file is refused on any finding that protects
   the site ("What the install refuses", below), all of them listed; the tidiness findings are the
   install's warnings, shown with the result, and every build with the theme on gives them again.
   It asks no version: what it needs of the file's age comes from the format list's result (for
   Part 3, always today's), which is where T-227 adds the admin's confirming.
9. **Stored as one design save** (5): one admin call, its batch the design record's update first,
   then the theme row, ignoring a repeat as `loadThemeFile` does (its author was checked at the
   version the trigger holds the save to), a plain insert of the release with its hash, then its
   rows. A failure stores nothing. D1 refusing the batch for its limits is turned into a message
   that the theme is too large to install; it's never split (T-159). The measurement says whether
   the inserts must also split by bytes, as `seed.mjs`'s do. It arrives off: no stylesheet, and
   the stored one's stamp stays, so nothing rebuilds; a stored stop is due again, as after any
   design save (one more send of the design).
10. **After a lost answer** (6): the installed read again; the ID and version there is
    installed. A retry is a new save from the version just read, which the trigger takes only if
    nothing else saved.

The save (9) sends the design's version from the first installed read (2), the one the checks ran
against, with that read's collapse widths.

### The format list

The install's first reading of a file goes through a list with one entry per format of the theme
file, as event sourcing's upcasters do, so a later format adds an entry and nothing else asks a
file's version (owner, 2026-12-24; T-227).

- Each entry: the last change for themes it began at, its schema, and a step from its form to the
  next entry's. The last entry is today's and has no step. The types join each step to its own
  entry's schema and the next's, so a chain that doesn't join fails the typecheck.
- A file's entry is the newest one begun at or before the version the file was made on (its
  `engines`, read as in 1). Before the first entry: refused as in 3. `engines` unreadable: today's
  entry, whose schema says why.
- The walk gives the file in today's form and whether it was made before the last change (it
  began at an older entry). That result is the only answer to a file's age the rest of the install
  has: T-227's confirming reads it.
- Today's schema checks a file's names against the names it's given, not names fixed inside it:
  Part 3 always gives this release's names. An older file brought to today's form still names
  what a release has had and this one hasn't (T-206 keeps or leaves those out, never renames them),
  so T-227 gives every name a release has had, and the pass's warnings for names this release
  hasn't do the rest. So T-227 adds entries and that one input, and changes nothing in today's.
- Part 3's list has one entry, today's, with today's theme file schema, both steps. Each entry's
  start is written in the list as a version, and a test fails when today's isn't
  `LAST_CHANGE_FOR_THEMES` (written by the release command), saying to add an entry for files made
  before: following the constant would, once T-227 adds older entries, send files of the format
  just left to an older entry's schema. In Part 3 a raise costs that one version, and files made
  before it are refused as older until T-227.
- It lives beside the theme file schema, as it's the file's format: the list and one function
  that walks it, in verzod's shape (a schema for each version, and a step between them). verzod itself
  needs zod 3. The published schema is unchanged.

### What the install refuses

The owner's rule (2026-12-24): the install refuses only what's broken or unsafe; tidiness findings
are warnings at install, as a hand-written file skips the release and whoever installs one likely
wrote it, and are flagged at release too. A finding's outcome mostly settles it already: left out
or never written refuses, deprecated warns. Where it doesn't (kept, advice), the finding says which
in a field set where it's made, and the type requires it on those outcomes alone, so every such
check states it, none can say the outcome's opposite, and no list is kept apart. The field goes on
the build's issues too, as findings are made from them. The install reads it; builds don't change.

Refused by the install's own steps:

| What                                                                                     | Why it's refused                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Made on a newer platform                                                                 | This release can't read it (T-206)                     |
| Made before the last change for themes                                                   | For now: installing one comes later (T-227)            |
| Fails today's schema: its shape, a name this release hasn't, a value not in its one form | Broken: not a file of today's format                   |
| Names itself as its parent                                                               | Broken                                                 |
| Can't become rows: a read of a part it lacks, `makes` with no maker, a rule shape twice  | Broken: it can't be stored                             |
| Another author than the installed theme's                                                | Protects the site: another's theme taken over (T-224)  |
| A version claiming less change than it makes                                             | Protects the site: children and sites trust it (T-204) |
| No release of its parent in its range installed                                          | Broken: it can't be checked or built                   |
| Its parent's release is built on a theme of its own                                      | "For the owner", 1                                     |
| It gains a parent while children of its theme are installed                              | "For the owner", 1                                     |
| Too large for one batch (found at the store, 9)                                          | Broken: a theme is stored whole or not at all (T-159)  |

The pass's findings:

| Finding                                                               | Sorted                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------ |
| Would load from elsewhere                                             | Unsafe (T-206); never reached: the schema refuses it (T-213) |
| A stop: the main theme's class can't be read, or the CSS is over 1 MB | Broken                                                       |
| Its parent's release can't be built (its class can't be read)         | Broken                                                       |
| A piece left out, whatever the cause (below)                          | Broken: part of what the author wrote is lost                |
| A value that doesn't fit its property or type by CSS's definitions    | Broken: a browser drops it                                   |
| A property set outside its place                                      | Protects the site: where boxes sit is the page's layout      |
| A property made from parts and set plainly on one target              | Broken: the cascade picks one, so the other is lost          |
| A main theme's missing token values                                   | Protects the site: their classes are missing (T-206, T-215)  |
| A stacked shadow on a size token (new)                                | Broken: the size classes draw nothing                        |
| A made property no rule joins ("styles nothing")                      | Tidiness (owner, 2026-12-24)                                 |
| A deprecated name                                                     | Tidiness: it still works                                     |
| A parent making the same property                                     | "For the owner", 2                                           |
| A rule setting a formula part                                         | "For the owner", 3                                           |
| A selector Sitefreq can't fit to the blocks components draw           | "For the owner", 4                                           |
| A theme three levels deep                                             | Never reached: refused before the pass ("For the owner", 1)  |
| Made on a newer platform (the rollback advice)                        | Never reached: refused at 1                                  |

A piece is left out for, among others: two rules for the same elements, two settings of a rule
giving one thing two values, joining a made property nobody makes, a value for the whole theme
for a formula part, a default or formula that can't be written, a rule with nothing left.

So a main theme whose made property only its children's rules join installs with its "styles
nothing" warning (draft 1's question 3). Flagged at release: Root's and Dark's test that they
build with nothing to warn about stops any finding, tidiness included, before their release
(`api/test/stylesheetPass.test.mjs`); other authors' themes are flagged where they're published
("For the owner", 5).

### The layers and callers

As T-201's "Where it runs is the caller's choice" has them:

1. **Checking** (plain code): one function runs 1 to 8 in order, given the two reads as functions,
   so the order lives in one place and each caller brings its own reads. It gives one of: refused
   (each reason), already installed, or ready (the rows, the hash and the warnings). It lives
   beside the builder and is loaded only where an install runs; the package export for the
   browser comes with its first browser caller, T-181.
2. **Reading** (domain code, behind admin calls on the design's router): the installed read gives
   the design's version (read first, as the rebuild's read does), the site's collapse widths, and
   a theme's author and installed releases (each one's ID, version and stored file hash, and
   whether it's built on a theme). The rows read gives the rows of the releases asked for, from `readThemeRows`, so a
   release that's off is read as one that's on.
3. **Storing** (domain code, behind an admin call): 9, the one way a release is written. Its
   input is checked with schemas made from the tables (`drizzle-orm/zod`, as the pages and tags
   routers do), with no `release_id` on the rows that carry one: the server gives them the
   release's, so a part, rule or setting can't be sent onto another release. The stamp is the
   server's (the checks ran on this release's code).
4. **Callers**: the seed runs the checking function with reads on its database in memory and
   stores through 3's domain function, with no tab, before `seed.mjs` copies the rows; the e2e
   setup's test theme likewise, stating `>=` the last change. The tests' fixtures that are meant
   to have findings are stored through 3's function alone. T-181 is the browser's first caller,
   on the first admin visit after a deploy. Who starts it for a site owner stays stage 6 (T-163).
   `loadThemeFile` goes.

The server checks what T-201 lists ("What the server checks"): the admin, the trigger and the
stamp, the database's keys, and a size limit, here on the request (T-201's is on the stylesheet,
which an install doesn't send), set from the measurement. Reading the input through its schemas
costs CPU too, so the measurement goes through them.

### The points to settle, settled

- **The one reading**: done by T-224, but for reporting in place of throwing (4). The seed's load
  moves onto it (Layers, 4).
- **The pass's results for an install**: the pass becomes a function of its own giving the CSS,
  the token list and every finding; `buildStylesheet` is it, with `warningsOf` of the findings, so
  the rebuild doesn't change. A stop stays `BuildStop`, which the install turns into a refusal.
- **Findings caused by the parent's left-out piece** don't count against a child, but a parent
  release made since the last change has no findings that leave a piece out, and the seed and
  T-181 check Dark against the Root they've just installed. So only a child from outside meets
  it, and the mark that says so comes with the first install of an outside file (T-163 or the
  theme store).
- **Reading a release that's off**: the rows read (Layers, 2). The newest release below, for the
  version check, is read whole, as `releaseLevel` takes the interface made from its pieces; it's
  rare enough to cost what Root's rows cost (T-201's rebuild send of all the design was 83 ms),
  within the owner's acceptance of over 10 ms once measured and told.
- **Names with no key**: a file in today's form names only this release's names, as its schema
  refuses any other, so a bare "FOREIGN KEY constraint failed" is only a bug. An older file's
  names are T-227's.
- **The version check**: `releaseLevel` as T-224 built it; the cases T-180 lists are the tests.
  Installing out of order is compared downward only: an accepted limit (owner, 2026-12-24).
- **Reading an older file**: T-227's, through the format list.
- **A draft's publish** isn't the install's caller in this part. The checking function takes what
  it checks, so a publish later says which pieces are new input. The conflict over a published
  release's `engines` stays for when releases travel.
- **A stacked shadow on a size token** (Part 1, item 5): a check in the pass, as each of Part 1's
  is, kept with its warning in a build (it's written whole) and refused by the install, as it's
  broken. Its message says a rule's `box-shadow` can stack shadows, as "What it should
  do" asks. It takes away what 3.0.0's installs would take, so Part 3's release is a major that
  raises the last change for themes (owner, 2026-12-23). The release command can't see a new
  check, so it's told: `--format takes-away`, as what a theme file may hold narrows.

### Checks

As Steps, item 4, through the functions a person's install uses:

- A repeat of the same release: "already installed", nothing written, also when the file's
  contents differ or today's schema refuses it. Another author refused, or one where the installed
  theme has none.
- A lost answer: the read after it finds the release; a retry from the old version is refused by
  the trigger, never written twice.
- A late failure (a key failing in the last insert) leaves nothing, the design's version included.
- A newer platform refused before the schema, a file with keys this release doesn't know among them.
- The format list: a file made at the last change read; one made before it refused with T-227's
  message, a child whose parent is a string (before 3.0.0) among them.
- Today's entry's start equal to `LAST_CHANGE_FOR_THEMES`, the test failing with its message when
  they differ.
- A child without its parent in range refused; a child checked against its parent's newest
  release in range while an older one is on; a parent built on a theme refused; a theme naming
  itself as its parent refused; a parent that can't be built refusing its child with its reason;
  a release gaining a parent while its theme's children are installed refused (if 1 agrees).
- A theme with no `class` refused with a message naming it; `tooLarge` naming the stylesheet.
- The version cases: a smaller change claimed; a skipped release (2.3.0 then 2.5.0); a file older
  than an installed release.
- What can't become rows, each case refused with all of them listed.
- A stop refused with its message; a finding that protects the site refused, with every such
  finding listed; a tidiness finding (a deprecated name, "styles nothing") installed with its
  warning; a main theme whose made property only a child joins installed with its warning.
- Each finding's field set where it's made, by the type; the rebuild's warnings unchanged.
- The stacked size shadow: a build's warning, the install's refusal.
- The seed and the e2e theme through the same function, and Root and Dark built byte for byte as
  before.
- A page from an older release refused; an install leaving the stored stylesheet's stamp; rows
  sent with another release's id stored under the new release.

### Accepted limits

- The file hash is worked out in the admin's browser and stored as sent: the server can't afford
  to work it out again, and admins are trusted (T-201's "Who may store a stylesheet").
- A request made by hand can edit an installed release: a class, read or join row pointing at
  another release's rule or setting, which the check of what the tables store looks for. Accepted
  as T-201 accepts a stylesheet sent by hand (owner, 2026-12-24).
- Installing out of order (2.5.0 after 2.6.0) is compared downward only, so a file moved by hand
  could claim a version the release above doesn't fit; the build warns when a child loses
  something (owner, 2026-12-24).
- Installing a theme is one save; a parent and child are two, so a child refused after its parent
  leaves the parent installed, off (T-159's "Complete-theme import: one transaction": each theme
  on its own).
- Every open editor tab's next design save asks to reload after an install.
- Until stage 6 (T-163) and the theme store (a later epic), only the seed and T-181 install,
  both the platform's own files.

### For the owner

1. **Three levels deep.** Builds keep a theme three levels deep, as Sitefreq writes it as any
   child (T-206); two levels is a limit T-185 has the app hold. Two ways an install makes one:
   a child whose parent's release is built on a theme (the install can't check it whole, the
   parent being left out of the pass for want of its own parent), and a release that gains a
   parent while children of its theme are installed, which turn three levels deep when they're on
   (a change of parent doesn't count in `releaseLevel`, so the release stays in their range, and
   switching themes on doesn't refuse it). Recommended: both refused as broken: the first at 6,
   the second at 6 too, the installed read then saying whether a theme has children installed.
   Counting a change of parent as a major instead would change T-204's rule.
2. **A parent making the same property** (or one it meets, as `border` meets `border-color`):
   kept by builds with a warning ("…makes X too…: its rules can use that formula"); T-185 has the
   app hold "a child making a property its parent makes". By the owner's rule it protects the site
   only if something is lost where the parent's rules and the child's meet, as with "never both".
   Recommended: check in Chrome first; if nothing is lost it's tidiness, which narrows T-185's
   limit to a warning at install.
3. **A rule setting a formula part**: kept by builds, written on that rule's elements in place of
   the formula; T-185 has the app hold "a worked-out part set by a rule". Recommended: tidiness,
   as it does what the author wrote and nothing is lost: a change to T-185's limit, narrowed to a
   warning at install.
4. **A selector Sitefreq can't fit to the blocks components draw**: kept by builds, styling only
   plain blocks. It depends on the site's collapse widths, not the file, and it isn't tidiness (a
   leftover): blocks drawn by components miss the rule's style. Recommended: a warning, as
   refusing it would install a file on one site and refuse it on another; the finding's field
   then says "warns at install" for it and for tidiness, named for both (5).
5. **Where other authors' themes are published.** The decision on question 2 has T-160 refuse a
   republished version for others' themes, and Stage Q2 has the theme store a later epic, T-160
   taking only Root and Dark, T-204's version check and the format's address. Recommended: the
   republish refusal and the tidiness flag for others' themes go with the store's epic; T-160's
   new lines say so once you agree (they say T-160 for now, as the decision on question 2 has it).
6. **New names** (each the owner's to approve):
    - Kept from draft 1: `stylesheetPass` (the pass with every finding), `themeInstall.ts`,
      `storeThemeRelease` called as `siteDesign.installTheme`.
    - New: `checkThemeInstall` (the one checking function); `THEME_FILE_FORMATS` (the format list,
      each entry's `since`, `schema` and `toNext`) and `toTodaysForm` (the function walking it);
      the finding's field `concern`, `'site'` or `'tidiness'` (or a name covering 4's case too),
      on kept findings and advice only; `themeFileFor`, today's schema made from the names it's
      given (the published schema is `themeFileFor` of this release's names);
      `readInstallState` called as `siteDesign.installState` (the design's version, the widths
      and a theme's releases, so more than its releases), and `siteDesign.releaseRows` (from
      `readThemeRows`).
    - Gone: `prepareThemeInstall` and `decideThemeInstall` (one function now), `readInstallInput`
      and `siteDesign.installInput` (two reads now), `themeFileByShape` (no reading by shape,
      T-227), `causedByThemeId` (with the first outside install, not Part 3).

### Order

1. The measurement (Steps, item 3; the owner's go-ahead, a throwaway D1 database): Root's install
   as one batch, through the store's real input schemas, its writes, time, and the Worker's CPU
   for the reads and the store, and the request's size. Before it, the fresh plan review below.
2. The plain code: reporting what can't become rows, the pass with every finding and each
   finding's field, the stacked size shadow, the format list, and the checking function.
3. The reads, the store and their calls; the seed, the e2e setup and the fixtures onto them;
   `loadThemeFile` goes.
4. Install's refusals and warnings in `docs/errors.md`'s terms, and `docs/themes.md`; the authors'
   doc T-204 asks for.
5. The release, a major raising the last change (`--format takes-away`); its notes say why, as
   the release's own list of changes can't (the format's hash is the same).

A fresh plan review by a separate agent once the owner has answered "For the owner", before 1;
then T-181.

### Review of draft 1

A separate agent reviewed draft 1 against the tickets and the code (2026-12-23). Its claims about
the code were checked and hold. Taken: a parent with a parent, a parent left out whole and a theme
naming itself as its parent refused (the draft let a child through unchecked); a finding depending
on themes outside the pass raised; the refusal order's change stated; the server giving rows their
release; the request's own size limit and the input schemas measured; the seed's and the fixtures'
ways of storing settled; the e2e theme's `engines`; the author with none; D1's limit errors; a
missing parent named by ID; a stop raised by the parent; the stacked shadow's message and T-224's
widening; a stored stop due again after an install; the parent's mark tied to the first outside
install, not the older file; an untrue claim about older files' shape; two citations in the wrong
form.

### The owner's answers (2026-12-24)

1. No older file installed in Part 3: the format list's first step, holding today's format only,
   and an older file refused saying it comes later (T-227). Draft 1's reading by shape and names
   lookup went.
2. "Already installed" by ID and version alone, as the release refuses a republished version
   (T-204); still second. Draft 1's hash comparison and its refusal of other contents went, and
   the step now comes before the schema.
3. The install refuses only what's broken or unsafe; tidiness is a warning ("What the install
   refuses").
4. Out-of-order installs compared downward only: an accepted limit.
5. The stacked size-shadow refusal built in Part 3, its release a major; T-224 stays as it is.
6. A hand-made request editing an installed release: an accepted limit, as T-201's.
7. The names revised for the answers ("For the owner", 6).

### Review of draft 2

A separate agent reviewed draft 2 against the owner's answers, the tickets and the code
(2026-12-24). Its claims about the code were checked and hold. Taken: the walk's result says a
file's age and today's schema takes the names it accepts, so T-227 only adds; each entry's start
written as a version, checked against the last change by a test; a release gaining a parent while
its theme's children are installed (1); T-185's limits named in 2 and 3, and 2's "not shown in a
build" corrected; the version half of the agreed step 2 moved, said; `tooLarge` not blamed on a
parent, and a parent left out whole never reached; the earlier release's hash from the installed
read; the finding's field only where the outcome doesn't settle it; ID and version read through
the picked entry's parts; the save's version from the first read; the tables retitled and
never-reached rows marked; a theme with no `class` named; the store as a later epic, and where
others' themes are published raised (5); the review before code; "already installed" saying a
changed file needs a new version; the stale lines in T-201, T-204 and T-227. Left for T-224's own
session: two lines of T-224 still saying the install refuses other contents under one version.

## Progress

- Part 1 done and pushed, 2026-12-22: T-213 to T-216 and T-221, released as 2.0.0. Next, Part 2:
  T-204's storage, its plan built from T-204's "What it should do" and Part 2 above, reviewed by
  a separate agent before the owner sees it.
- Part 3's plan, draft 2 (2026-12-24), with the owner's answers to draft 1: its questions ("For
  the owner") wait for the owner.
