---
id: T-180
name: 'One safe theme import'
epic: 'Split: safe setup and themes'
type: feature
state: started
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
        T-231,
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
- After a lost answer, read by ID and version before trying again; a plain insert of the release
  makes a second install of it fail instead of writing into it.
- One batch of Root fits D1's limits (measured on a throwaway live database, 2026-12-24: "The
  measurement", below).
- Values are written through the one function that writes a value and its read rows (T-185's "A
  stored value"), as the seed does (T-190).
- A side's logical and physical names (`margin-top`, `margin-block-start`) count as one property
  for "made from parts or set plainly, never both" (T-185's Parts). The pairs live with the
  design system's property list, made from a source or checked both ways: CSS Logical Properties
  names them "logical property groups"; whether browser data lists them is to check.
- The words inside a value (units, functions, keywords, colour spaces) are checked here, not by
  database keys; an upgrade of css-tree or mdn-data checks the platform's own theme files again in
  the same change (T-185's "How they're built"). A site's stored values a newer release refuses
  are a warning, never a refusal, and a draft's publish keeps the values it didn't change as stored
  (T-204, T-201's "New input is refused, a build warns").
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
  parts, so a stacked one would draw nothing (T-190). So is one that reads another token, for the
  same reason. Stacked size tokens are T-196's idea.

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

- **The seed's looser path for its own rules is gone** (T-159's plan had one). Selectors aren't
  stored or read any more: the build makes each from the rule's shape (T-185).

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
   form; kept in the release record only, owner, 2026-12-24).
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
   2026-12-24). Another release of the theme installed: the file's author and parent must be the
   installed theme's, as neither ever changes (T-224, T-204), and its version is checked against the
   earlier releases (T-204's "A theme file's version is checked too").
3. **Its parent**: a child installs only when a release of its parent in the child's range is
   installed, and is checked against the newest such release, on or off, as the value check needs
   its parent's part types and "never both" runs across a theme and its children (T-159:
   "validate all data and references"). Its parent must be a main theme, and a theme's parent never
   changes (T-204, owner, 2026-12-24). An install-time check only: builds still check a child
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
  read returns a release's rows; measured with the install, and covered by the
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
  theme store).

### The measurement (2026-12-24)

With the owner's go-ahead, on a throwaway D1 database and Worker on the account's free plan, both
deleted after: T-224's tables, Root installed three times as one batch through input schemas made
from the tables (`drizzle-orm/zod`) and `insertsOf` as it is.

| What                     | Measured                                                                |
| ------------------------ | ----------------------------------------------------------------------- |
| Root's rows              | 2,653, in 177 statements                                                |
| The request              | 558 KB of JSON                                                          |
| Writes Cloudflare counts | 16,504 an install (6.2 a row, its indexes included)                     |
| Waiting for D1           | 163–268 ms, 23–46 of them SQL                                           |
| The Worker's CPU         | 63–118 ms, nearly all of it parsing, checking and making the statements |
| The same release again   | Refused by its key, nothing of it left                                  |

- **One batch fits**, so nothing splits it. Over the free plan's stated 10 ms of CPU, as sending the
  design is (83), and accepted the same way ("For the owner", 3). About six installs of Root a day
  fit the free plan's 100,000 writes.
- **Not tested**: a statement near D1's 100 KB, as Root's largest insert is about 6 KB. A theme whose
  batch D1 refuses is told it's too large; it's never split across batches (T-159).

### Steps

1. Part 1: T-213, T-214, T-215, T-216 and T-221, each planned, reviewed and built in turn.
2. A ticket for T-204's storage; its plan and review.
3. The measurement: done, above.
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

## Plan for Part 3 (draft 4, 2026-12-24)

Draft 3 revised after its review and the measurement. On T-224's tables and code as committed: a
change there moves this plan with it. Planning only.

### Where things stand

- **T-224 has done most of "The one reading".** `themeRowsOf` makes a release's rows from a file
  with no database, in the plain-rows shape `readThemeRows` reads from the database, and both go
  through `themePieces` and the pass. `themeInterfaceOf`, `themeFileHash` (SHA-256 of the file made
  from the rows, kept in the release record, never in the database) and `releaseLevel` work out
  what a change of version must be. A theme's author and parent are the theme's own, the same in
  every release; a release holds which of its parent's versions it works with. What's left:
  `themeRowsOf` _throws_ on what can't become rows (a setting or read of a part the theme lacks,
  `makes` in a main theme that doesn't make the property, a shape twice), and stops at the first.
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
- **A finding doesn't say whether it refuses an install.** Each has an outcome (kept, deprecated,
  left out, never written, advice) and its words. "Kept" holds both kinds: a value a browser drops,
  and a made property that styles nothing.
- **A finding doesn't say when another theme caused it**: a read of a part that was left out, and a
  rule joining a made property whose formula was left out, are told apart only in the words, and a
  child whose parent is left out whole is only named in the parent's finding.
- **Nothing reads a file by its format.** The file's schema is both steps (shape, then this
  release's names), always, and the only check of a file's age is `engines` for a newer platform.
- **A size shadow that draws nothing isn't checked anywhere.** Part 1's item 5 left a stacked one's
  refusal to the install; nothing refuses or warns of it. A size token that reads another
  (`--sf-shadow-md` as `{ "token": "--sf-shadow-lg" }`) is the same loss: its pieces are written
  `initial`, and the classes draw from the pieces. Root and Dark have neither.
- **The rebuild reads only releases that are on**; nothing sends a release that's off.
- **The release command can't see a new check.** It raises the last change for themes only for a
  take-away it can see or is told of: a name removed, a stricter place, `--grammar takes-away` or
  `--format takes-away`.
- **Root fits one batch** ("The measurement", above); Dark is 47 rows in 8 statements. D1's limits
  (checked 2026-12-24, developers.cloudflare.com/d1/platform/limits): a batch counts as one query
  against 1,000 a request on the free plan; each statement in it is at most 100 KB with at most 100
  bound values; 30 seconds for the whole batch.
- **The file's schema limits only the author's length.** The columns also limit the theme's name (256
  characters), its class (64), a part's name and label (128) and type (256), the versions (32) and a
  rule's shape key (2,048). Tried: a 300-character name passes the file's schema.
- **Versions**: Sitefreq 3.0.0, the last change for themes 3.0.0; Root and Dark state `>=3.0.0`.
- **Libraries for the format list** (checked on npm, 2026-12-24): verzod 0.5.1 needs zod 3 (its
  peer is `^3.22`), and this repo is on zod 4. No package is named json-up.

### What it does, in order

The agreed order (Part 3, 1 to 6), each step's inputs read when it needs them. All of it but the
calls is plain code, run in an admin's browser or a command. One change: the agreed step 2 holds
the version check too, which needs the file's interface, so that half comes after the rows (5);
"already installed" stays second.

1. **Made on a newer platform** (1): `engines` read from the raw JSON alone, before the schema, in its
   one form (`>=X.Y.Z`); anything else is unreadable, as semver reads `*` or `<4` as 0.0.0. One
   function reads it here and for the rollback advice. Newer than this platform: refused with T-206's
   message. Unreadable: on, and the schema says why.
2. **Already installed** (2): the file's ID and version, as the raw JSON has them, among the installed
   read's releases (Layers, 2): "already installed", and nothing is written, whatever the file holds
   now or was made on, as a published version's contents never change (T-204). Its message says a
   changed file needs a new version, as an author installing an edited file by hand would otherwise
   see nothing happen. Unreadable: on, and the schema says why.
3. **Today's form**: a file made before the last change for themes is refused: "This theme was made on
   Sitefreq 2.4, before the last change to what themes can use (3.0). Installing such a theme comes
   later." (T-227). Else the format list (below) brings the file to today's form; every step after
   this sees today's form only. A file that fails today's schema is broken and refused with the
   schema's messages (T-221). A file naming itself as its parent is refused (the table's key would
   take it).
4. **Its rows**: `themeRowsOf`, then its pieces. What can't become rows is reported, not thrown:
   every case, each in the pass's words (its theme, the piece, why), and no rows when there's any;
   a rule whose shape key is over its column's length is one of them. Each refuses the file, as
   T-224 and "The one reading" agree.
5. **Author, parent and version** (2), from the installed read. The author and the parent are the
   theme's, so a file whose author or parent isn't the installed theme's is refused, one of them
   having none included (T-224's item 1; owner, 2026-12-24): giving a site's own theme an author is
   its first release's, not an install's, and a theme built on another parent is a new theme. Then
   T-204's version check against the newest installed release below the file's version, its rows
   read (the rows read, Layers, 2). The two interfaces say whether the change is a major, a minor or
   neither, and the file's rise (`semver.diff`) must be at least that; any higher version covers
   neither. It's the comparison inside `releaseLevel`, as a function of its own that `releaseLevel`
   uses too. No hash is made: making one throws on a release holding a value this one can't read, so
   a damaged old release would block its own update (tried: its interface can still be made). None
   below: nothing to compare.
6. **Its parent** (3): the installed read for the parent's ID. No release of it in the child's
   range: refused, naming the parent (its ID when none of its releases is installed) and the
   range. A parent that itself has a parent: refused, saying a theme is built on a main theme, as
   themes are two levels deep. As a theme's parent never changes, that holds for good, so nothing
   checks it when themes are switched on. A child with that release's class: refused, as two themes
   that are on can't share one, and a child is on only with its parent. Else the newest such
   release's rows are read, on or off.
7. **The checks** (4): the pass, run over the theme alone (a main theme, first) or its parent's
   release then it (a child), giving every finding. It runs at the platform's own collapse widths, as
   no finding depends on them, so the site's aren't read. Only the
   file's own findings count, but for a child: the parent's class unreadable (`mainThemeDamaged`,
   about the first theme) refuses it, saying it's the parent's release that can't be built and
   why. (The parent can't be left out whole here: it's first, and one built on a theme is refused
   at 6.) `tooLarge` refuses the theme, saying the stylesheet with it is too large. A theme with
   no `class` is refused with a message naming `class`, not the build's words.
8. **The decision** (4), by the owner's rule: any finding of severity `'error'` refuses the file
   ("What the install refuses", below), all of them listed; the `'warning'` ones are shown with the
   result, and every build with the theme on gives them again. It asks no version: what it needs of
   the file's age comes from the format list's result (for Part 3, always today's), which is where
   T-227 adds the admin's confirming.
9. **Stored as one design save** (5): one admin call, its batch the design record's update first,
   then the theme row, ignoring a repeat as `loadThemeFile` does (its author and parent were
   checked at the version the trigger holds the save to), a plain insert of the release, then its
   rows. A failure stores nothing. D1 refusing the batch for its limits is turned into a message
   that the theme is too large to install; it's never split (T-159). It arrives off: no stylesheet, and
   the stored one's stamp stays, so nothing rebuilds; a stored stop is due again, as after any
   design save (one more send of the design).
10. **After a lost answer** (6): the installed read again; the ID and version there is
    installed. A retry is a new save from the version just read, which the trigger takes only if
    nothing else saved.

The save (9) sends the design's version from the first installed read (2), the one the checks ran
against.

### The format list

The install's first reading of a file goes through a list with one entry per format of the theme
file, as event sourcing's upcasters do, so a later format adds an entry and nothing else asks a
file's version (owner, 2026-12-24; T-227).

- Two facts are kept apart, both answered in `toTodaysThemeFile`. **Which format a file is in** picks
  its entry. **Whether it was made before the last change for themes** is its `engines` compared once
  with `LAST_CHANGE_FOR_THEMES`, which also rises with no change of format: a name taken away, a
  stricter place, a grammar take-away, a new check. So those need no entry.
- Each entry: the version its format began at (`since`), its `schema`, and a step from its form to
  the next entry's (`toNext`). The last entry is today's and has no step. The types join each step
  to its own entry's schema and the next's, so a chain that doesn't join fails the typecheck.
- A file's entry is the newest one begun at or before the version it was made on (its `engines`, read
  as in 1). `engines` unreadable: today's entry, whose schema says why.
- The walk gives the file in today's form and whether it was made before the last change. That result
  is the only answer to a file's age the rest of the install has: in Part 3 it refuses the file (3);
  T-227's confirming reads it instead.
- Today's schema is made from the names it's given (`themeFileSchemaFor`), not names fixed inside
  it: Part 3 always gives this release's names. An older file brought to today's form still names
  what a release has had and this one hasn't (T-206 keeps or leaves those out, never renames them),
  so T-227 gives every name a release has had, and the pass's warnings for names this release
  hasn't do the rest. So T-227 adds entries and that one input, and changes nothing in today's.
- Part 3's list has one entry, today's, with today's theme file schema, both steps. The release
  command keeps its `since` true: told `--format takes-away` with the format's hash changed, it
  refuses unless today's entry begins at the version being released, saying to add an entry for the
  files made before. A test can't, as only the release knows which way a format changed.
- It lives beside the theme file schema, as it's the file's format: the list (`THEME_FILE_FORMATS`)
  and one function that walks it (`toTodaysThemeFile`), in verzod's shape (a schema for each
  version, and a step between them). verzod itself needs zod 3. The published schema changes only by the lengths.

### What the install refuses

The owner's rule (2026-12-24): the install refuses only what's broken or unsafe; tidiness findings
are warnings at install, as a hand-written file skips the release and whoever installs one likely
wrote it, and are flagged at release too. Each finding has a severity, `'error'` (it refuses an
install) or `'warning'`. Its outcome mostly settles it already: left out or never written is an
error, deprecated a warning. On the other two (kept, advice) the finding states `severity` where
it's made, and the type requires it on those alone, so every such check states it, none can say the
outcome's opposite, and no list is kept apart. The field goes on the build's issues too, as
findings are made from them. The install reads it; builds don't change.

Refused by the install's own steps:

| What                                                                                     | Why it's refused                                       |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Made on a newer platform                                                                 | This release can't read it (T-206)                     |
| Made before the last change for themes                                                   | For now: installing one comes later (T-227)            |
| Fails today's schema: its shape, a name this release hasn't, a value not in its one form | Broken: not a file of today's format                   |
| Names itself as its parent                                                               | Broken                                                 |
| Can't become rows: a read of a part it lacks, `makes` with no maker, a rule shape twice  | Broken: it can't be stored                             |
| Another author than the installed theme's                                                | Protects the site: another's theme taken over (T-224)  |
| Another parent than the installed theme's, or one where it has none                      | Broken: it's another theme (T-204)                     |
| A version claiming less change than it makes                                             | Protects the site: children and sites trust it (T-204) |
| No release of its parent in its range installed                                          | Broken: it can't be checked or built                   |
| Its parent has a parent                                                                  | Broken: themes are two levels deep (T-185)             |
| Its parent's class as its own                                                            | Broken: it could never be switched on                  |
| Too large for one batch (found at the store, 9)                                          | Broken: a theme is stored whole or not at all (T-159)  |

The pass's findings (broken, unsafe and protecting the site are errors; tidiness is a warning):

| Finding                                                                                | Sorted                                                        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Would load from elsewhere                                                              | Unsafe (T-206); never reached: the schema refuses it (T-213)  |
| A stop: the main theme's class can't be read, or the CSS is over 1 MB                  | Broken                                                        |
| Its parent's release can't be built (its class can't be read)                          | Broken                                                        |
| A piece left out, whatever the cause (below)                                           | Broken: part of what the author wrote is lost                 |
| A value that doesn't fit its property or type by CSS's definitions                     | Broken: a browser drops it                                    |
| A property set outside its place                                                       | Protects the site: where boxes sit is the page's layout       |
| A property made from parts and set plainly on one target ("never both")                | Broken where the two meet: one is lost (below)                |
| A main theme's missing token values                                                    | Protects the site: their classes are missing (below)          |
| A size shadow that isn't one shadow (new)                                              | Broken: the size classes draw nothing                         |
| A made property no rule joins ("styles nothing")                                       | Tidiness (owner, 2026-12-24)                                  |
| A deprecated name                                                                      | Tidiness: it still works                                      |
| A child making a property its parent makes, or one it meets (`border`, `border-color`) | Broken: one formula hides the other (below)                   |
| A rule setting a formula part                                                          | A warning: it does what the author wrote (owner, 2026-12-24)  |
| A selector Sitefreq can't fit to the blocks components draw                            | Never reached (below); a warning, as it'd be Sitefreq's fault |
| A theme three levels deep                                                              | Never reached: refused at 6 (an error)                        |
| Made on a newer platform (the rollback advice)                                         | Never reached: refused at 1 (an error)                        |
| Its stated Sitefreq versions can't be read                                             | Never reached: the schema refuses it (an error)               |
| A colour function given only numbers, or a part's type not in CSS's notation           | Never reached: the schema refuses it (an error)               |
| A name this release hasn't, where a build keeps it                                     | Never reached: the schema refuses it; a warning, for T-227    |

A piece is left out for, among others: two rules for the same elements, two settings of a rule
giving one thing two values, joining a made property nobody makes, a value for the whole theme
for a formula part, a default or formula that can't be written, a rule with nothing left.

**A child making its parent's property** (owner, 2026-12-24): checked in Chrome, a child's red chip
turned its parent's grey where the parent's rule was more specific, even with the child's formula
reading the parent's part; setting the parent's part gave the right colour. So its message says to
set the parent's part instead, and T-185's limit stands. Builds keep it with a warning, as now.

**"Never both"** is T-185's agreed rule, across a theme and its parent. It compares rules by what
they set and on which target, not by whether one element can match both (a chip's and `hr.sf`'s
are flagged together), as Sitefreq can't tell which rules meet. So it can refuse a theme that loses
nothing; the author can make the property from parts in both, or set the parent's part.

**A theme with no parent is a main theme**, so it sets every token with no default. One made for a
section, taking the rest from the theme around it, is a child and names its parent (owner,
2026-12-24).

**A rule setting a formula part** narrows T-185's limit ("a worked-out part set by a rule") to a
warning at install.

**The selector that can't be fitted**: a rule's selector is made by Sitefreq from class names, and
every shape a rule can make (81,840 selectors) was put through the rewrite on 2026-12-24; none was
refused, whatever the site's collapse widths.

So a main theme whose made property only its children's rules join installs with its "styles
nothing" warning (draft 1's question 3). Flagged at release: Root's and Dark's test that they
build with nothing to warn about stops any finding, tidiness included, before their release
(`api/test/stylesheetPass.test.mjs`); other authors' themes are flagged where they're published,
the theme store's (a later epic).

### The layers and callers

As T-201's "Where it runs is the caller's choice" has them:

1. **Checking** (plain code, `themeInstall.ts`): one function, `checkThemeInstall`, runs 1 to 8 in
   order, given the two reads as functions, so the order lives in one place and each caller brings
   its own reads. It gives one of: refused (each reason), already installed, or ready (the rows and
   the warnings). It lives beside the builder and is loaded only where an install runs; the package
   export for the browser comes with its first browser caller, T-181.
2. **Reading** (domain code, behind admin calls on the design's router): the installed read
   (`readInstallState`, called as `siteDesign.installState`) gives the design's version (read first,
   as the rebuild's read does), and a theme's author, parent and installed releases (each one's ID,
   version and class). The rows read
   (`siteDesign.releaseRows`) gives the rows of the releases asked for, from `readThemeRows`, so a
   release that's off is read as one that's on.
3. **Storing** (domain code, `storeThemeRelease`, called as `siteDesign.installTheme`): 9, the one
   way a release is written. Its input is checked with schemas made from the tables
   (`drizzle-orm/zod`, as the pages and tags routers do), whose lengths the file's own schema already
   holds, so a file that passes the checks is never refused here for one; with no `release_id` on the rows that
   carry one: the server gives them the release's, so a part, rule or setting can't be sent onto
   another release. The stamp is the server's (the checks ran on this release's code).
4. **Callers**: the seed runs the checking function with reads on its database in memory and
   stores through 3's domain function, with no tab, before `seed.mjs` copies the rows; the e2e
   setup's test theme likewise, stating `>=` the last change. The tests' fixtures that are meant
   to have findings are stored through 3's function alone. T-181 is the browser's first caller,
   on the first admin visit after a deploy. Who starts it for a site owner stays stage 6 (T-163).
   `loadThemeFile` goes.

The server checks what T-201 lists ("What the server checks"): the admin, the trigger and the
stamp, the database's keys, and a size limit, here on the request (T-201's is on the stylesheet,
which an install doesn't send): a few times Root's 558 KB, its number set as it's built.

### The points to settle, settled

- **The one reading**: done by T-224, but for reporting in place of throwing (4). The seed's load
  moves onto it (Layers, 4).
- **The pass's results for an install**: the pass becomes a function of its own (`stylesheetPass`)
  giving the CSS, the token list and every finding; `buildStylesheet` is it, with `warningsOf` of
  the findings, so the rebuild doesn't change. A stop stays `BuildStop`, which the install turns
  into a refusal.
- **Findings caused by the parent's left-out piece** don't count against a child, but a parent
  release made since the last change has no findings that leave a piece out, and the seed and
  T-181 check Dark against the Root they've just installed. So only a child from outside meets
  it, and the mark that says so comes with the first install of an outside file (T-163 or the
  theme store).
- **Reading a release that's off**: the rows read (Layers, 2). The newest release below, for the
  version check, is read whole through it, rather than by a second, narrower read: an install is
  rare, and it's about what sending the design costs (83 ms of CPU), which the owner has accepted.
- **Names with no key**: a file in today's form names only this release's names, as its schema
  refuses any other, so a bare "FOREIGN KEY constraint failed" is only a bug. An older file's
  names are T-227's.
- **The version check**: the interface comparison in T-224's `releaseLevel`, without its hash (5);
  the cases T-180 lists are the tests. Installing out of order is compared downward only: an accepted limit (owner, 2026-12-24).
- **Reading an older file**: T-227's, through the format list.
- **A draft's publish** isn't the install's caller in this part. The checking function takes what
  it checks, so a publish later says which pieces are new input. The conflict over a published
  release's `engines` stays for when releases travel.
- **A size shadow that draws nothing** (Part 1, item 5): a check in the pass, as each of Part 1's is,
  that a shadow size token holds one shadow, not `none` (Progress, "Changed while building"). Kept with its
  warning in a build (it's written whole) and refused by the install, as it's broken. Several
  shadows: the message says a rule's `box-shadow` can stack them, as "What it should do" asks. A read
  of another token: it says to give the token that shadow's own values, as the classes draw from the
  pieces.
- **Text longer than its column**: the lengths go in the theme file's schema, beside the author's, and
  a test checks each against its column's. The shape key, made from a rule, is reported with what
  can't become rows (4).
- **The release**: these take away what 3.0.0 would take, so Part 3's release is a major that raises
  the last change for themes (owner, 2026-12-23). The lengths change the format's hash, so the release
  command asks which way, `--format takes-away`; it can't see the new check.

### Checks

As Steps, item 4, through the functions a person's install uses:

- A repeat of the same release: "already installed", nothing written, also when the file's
  contents differ or today's schema refuses it. Another author or parent refused, or one where the
  installed theme has none, and the other way round.
- A lost answer: the read after it finds the release; a retry from the old version is refused by
  the trigger, never written twice.
- A late failure (a key failing in the last insert) leaves nothing, the design's version included.
- A newer platform refused before the schema, a file with keys this release doesn't know among them;
  `engines` of `*` refused by the schema, not as made on 0.0.0.
- A file made at the last change read; one made before it refused with T-227's message, a child whose
  parent is a string (before 3.0.0) among them.
- The release command refusing a format that takes away while today's entry begins at another
  version, and taking a raise of the last change with the format the same.
- A child without its parent in range refused; a child checked against its parent's newest release
  in range while an older one is on; a parent with a parent of its own refused; a child with its
  parent's class refused; a theme naming itself as its parent refused; a parent that can't be built refusing its child with its reason.
- A theme with no `class` refused with a message naming it; `tooLarge` naming the stylesheet.
- The version cases: a smaller change claimed; a skipped release (2.3.0 then 2.5.0); a file older
  than an installed release; a new release taken where the installed one holds a value that can't be
  read.
- What can't become rows, each case refused with all of them listed, a shape key too long among them.
- Each length in the file's schema equal to its column's.
- A stop refused with its message; an error refused, with every error listed, a child making its
  parent's property among them; a warning (a deprecated name, "styles nothing", a rule setting a
  formula part) installed and shown; a main theme whose made property only a child joins installed
  with its warning.
- Each kept finding's and advice's severity stated where it's made, by the type; the rebuild's
  warnings unchanged.
- A size shadow of several shadows, and one reading another token: a build's warning, the install's
  refusal, each with its own message; `none` too.
- The seed and the e2e theme through the same function, and Root and Dark built byte for byte as
  before.
- A page from an older release refused; an install leaving the stored stylesheet's stamp; rows
  sent with another release's id stored under the new release.

### Accepted limits

- A request made by hand can edit an installed release: a class, read or join row pointing at
  another release's rule or setting, which the check of what the tables store looks for. Accepted
  as T-201 accepts a stylesheet sent by hand (owner, 2026-12-24).
- A child is checked against its parent's newest installed release in range, not the one that's on. A
  child using a part that only the newest has installs, can be switched on with an older parent in
  its range, and loses that piece with a build's warning. Only a file whose `parent.versions` was
  written by hand too low can do it, as a publish writes `^` the parent that's on.
- Installing out of order (2.5.0 after 2.6.0) is compared downward only, so a file moved by hand
  could claim a version the release above doesn't fit; the build warns when a child loses
  something (owner, 2026-12-24).
- Installing a theme is one save; a parent and child are two, so a child refused after its parent
  leaves the parent installed, off (T-159's "Complete-theme import: one transaction": each theme
  on its own).
- Every open editor tab's next design save asks to reload after an install.
- Until stage 6 (T-163) and the theme store (a later epic), only the seed and T-181 install,
  both the platform's own files.

### Order

1. The plain code: reporting what can't become rows, the pass with every finding and each finding's
   severity, the message for a child making its parent's property, the size shadow, the lengths, the
   interface comparison on its own (its name the owner's to approve), the format list, and the
   checking function.
2. The reads, the store and their calls; the seed, the e2e setup and the fixtures onto them;
   `loadThemeFile` goes.
3. Install's refusals and warnings in `docs/errors.md`'s terms, and `docs/themes.md`; the authors'
   doc T-204 asks for.
4. The release, a major raising the last change (`--format takes-away`); its notes name the new
   check, as the release's own list of changes can't see one.

Then T-181.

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

To draft 1:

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
7. The names revised for the answers.

To draft 2:

1. Three levels deep: a theme's parent never changes, so it's the theme's, not a release's (T-204,
   T-224). The install refuses a parent that has a parent, and a file with another parent than the
   installed theme's; draft 2's check for a release gaining a parent went.
2. A child making its parent's property: refused, after the Chrome check.
3. A rule setting a formula part: a warning.
4. A selector that can't be fitted: not asked, as no rule can make one.
5. Other authors' themes: refusing a republished version and flagging tidiness go with the theme
   store's epic, not T-160, as the store does.
6. The names, as used above.
7. The file hash isn't stored in the database (T-224).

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

### Review of draft 3

A separate agent reviewed draft 3 against the owner's answers and T-224's code (2026-12-24,
`~/cfp-stack-parked/overnight-2026-12-24/t180-part3-review-draft3.md`). Its claims about the code were
checked and hold. Taken: the version check without a hash; a file's format kept apart from the last
change for themes; a child with its parent's class; a size shadow reading another token; the columns'
lengths in the file's schema; "already installed" before any entry's schema; the newest parent
checked, not the one that's on, as a limit; a severity for every finding; `engines` in its one form
only; the collapse widths not read. Not taken: an incomplete theme with no parent let in for a
section, as that's a child (owner), and "never both" stays refused, its reason said truly.

## Progress

- Part 1 done and pushed, 2026-12-22: T-213 to T-216 and T-221, released as 2.0.0. Next, Part 2:
  T-204's storage, its plan built from T-204's "What it should do" and Part 2 above, reviewed by
  a separate agent before the owner sees it.
- Part 2 built as T-224 (2026-12-24).
- Part 3's plan, draft 4 (2026-12-24), after three reviews, the owner's answers and the measurement.
  Next: build it, from "Order".
- Part 3 built, 2026-12-24, on `overnight-2026-12-24/t180-part3-plan`: every step of "Order", released
  as 4.0.0. Reviewed by a separate agent; its findings taken. The comparison split out of
  `releaseLevel` is `interfaceChange` (owner, 2026-12-24). Next: merge after T-224 is live, then T-181.
- **Changed while building**, beside the plan's text:
    - `none` isn't taken for a shadow size. Checked in Chrome: a rule stacking the token with a ring
      lost both, with no warning. A shadow of lengths 0 and `transparent` keeps the ring, as
      Tailwind writes no shadow, and the message says to write that. So `<shadow>#` stays what a
      shadow token holds.
    - A part's type that takes a value of over 300 pieces is refused (a value's own limit):
      `<length>{1,1000000000}` ran the check out of memory.
    - A theme's ID is written in lower case only: the same ID in capitals installed as another theme,
      past the author check.
    - A version's numbers have at most 15 digits, as semver can't compare larger ones.
