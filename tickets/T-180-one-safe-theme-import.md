---
id: T-180
name: 'One safe theme import'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-163, T-177, T-179, T-181, T-185, T-190, T-196, T-201, T-204, T-206]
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

## Plan (draft, 2026-12-22; not yet seen by the owner)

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

### Part 1: one reading of a theme, and the checks

**One reading.** "Install and every build agree" needs the install to see what a build would
find, through the build's own code, not a second reader. So the install's first half is built
now: one plain function makes a file's rows, with no database (split out of `loadThemeFile`, given
its parent's rows rather than reading them), and its rows go through the build's own reading
(`themePieces`) and pass, in memory, with the parent's first; the findings that name the file's
theme are the install's. Part 3's "one plain function checks a file and makes its rows" is this
one, and the seed's load, Part 3's install and a draft's publish (T-204) all use it.

- **The file's schema stays as T-206 left it.** A file made on or after the last change to what
  themes can use is checked whole, both steps, and refused on any issue, every issue listed with
  its place in the file, as today. A file made before it is read by shape alone (the step a build
  reads stored rows with), so what this release hasn't is a build's finding, not a refusal
  (T-206: such a theme installs once the admin confirms). That list gives one cause per piece left
  out, as a build's report does; the admin is choosing whether to install, not fixing the theme.
- How the schema's shape-only step reads a whole file is settled in code, keeping T-206's rule:
  no second, looser copy of the schema.

**The checks.** Each goes into the one walk over a value or the per-piece pass. In a build, T-206's
rule decides the outcome: kept if Sitefreq can still write it, left out only if it can't.

| Check                                         | Its source                                                                                                                                                                                                                                                                                                                                             | In a build                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| A value fits its property                     | css-tree's lexer against the property's syntax; each read replaced by a sample of its token's or part's type; each distinct property and value once a build                                                                                                                                                                                            | Kept, as T-206 says                                                                                                      |
| A property only where it may be set           | The design system's `place` for each property                                                                                                                                                                                                                                                                                                          | Kept: it can still be written                                                                                            |
| ... a box's own content                       | Markers' `holdsBlocks`; for elements, a list made by a command from the editor's node types into the shared package, with a test that fails when it's out of date; component-only elements follow HTML (T-185's "Values" 3). The validator's rules that read CSS read the same list, so they stop flagging such a box (same item)                      | Kept                                                                                                                     |
| Made from parts or set plainly, never both    | T-185: per longhand, a side's logical and physical names as one; per target (the element, or its `::before`/`::after`); across a theme and its children. The pairs from the CSS Logical Properties spec's "logical property groups": W3C's own data of its specs (webref) may list them, to check; otherwise a list checked both ways against the spec | Kept: both are written, and the cascade picks one                                                                        |
| A stacked shadow on a size token              | The token's kind                                                                                                                                                                                                                                                                                                                                       | Kept, as it's written whole; the warning says the size classes draw one shadow, and a rule's `box-shadow` can stack them |
| A main theme sets every token with no default | The design system's tokens and their defaults                                                                                                                                                                                                                                                                                                          | Advice, naming the tokens: without a value its classes are missing                                                       |

- **What the release record holds grows**: each property's place, and which boxes hold blocks
  (the markers' `holdsBlocks` and the elements' list), join the names and grammar in the record of
  the last release (T-206). A narrowing raises the last change to what themes can use, worked out
  by the release command as a removed name is: a property allowed in fewer places, or a box that
  comes to hold blocks (it loses what a theme may set on a box's own content). Otherwise a
  narrowing would make every older theme a broken file, refused whole. Nothing is left out after
  one, only warned about, so it needs no deprecation first. As the elements' list is made from the
  editor's node types, a change to the editor's schema can make a platform major.
- **Messages**: a value that fits none of the file's forms names the form meant, told by the key
  only it has (`unit`, `colorSpace`, `function`, `token`, `part`…), and gives that form's reason
  alone, as better-ajv-errors does for JSON Schema (owner, 2026-12-16). It's the file's shape, so
  it's the file's check, not the pass's.
- Root and Dark must still build with no warnings; a check they trip is a fault in them, fixed in
  their files in the same change (they're the platform's own, edited in the repo).
- **Measure:** the value check on Root in the browser, as every rebuild after an update runs it.

### Part 3: the install

What it does, in this order:

1. **Made on a newer platform**: refused before anything else, with T-206's message ("This theme
   needs Sitefreq 1.9 or later. Update the platform, then install it."). Read from the file's
   JSON before its schema, as a newer file may hold keys this release doesn't know, which the
   schema refuses before it reaches `engines`.
2. **Already there**: the same ID and version installed with the same contents is "already
   installed", and nothing is written. The same ID and version with other contents is refused.
   Earlier releases of the ID installed: see "For the owner", 2.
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

**Measure first** (a throwaway D1 database on the account, with the owner's go-ahead): Root's
install as one batch. The rows and statements, the writes Cloudflare counts (T-204's "Costs"), the
time, and the Worker's CPU to read the request and make the statements (sending the design to
rebuild from took 83 ms against the free plan's 10). The request has a size limit. If one batch
doesn't fit D1's limits, the file is refused with a message; a theme is never split across batches
(T-159).

### Steps

1. Part 1: the function that makes a file's rows, the seed's load moved onto it, and the
   install's reading through the build's pass; then each check, each with its tests; then the
   release record's new lists.
2. A ticket for T-204's storage; its plan and review.
3. The measurement (go-ahead).
4. Part 3, with tests: a repeat of the same release, a lost answer, a late failure leaving
   nothing, a newer platform refused, a child without its parent refused, an older theme's
   findings, and the seed through the same function.
5. Install's refusals in `docs/errors.md`'s terms; the authors' doc T-204 asks for.

### For the owner

1. **The order**: T-204's storage between Part 1 and the install (recommended above).
2. **A file's version against earlier releases**: T-204 says the file's version must be the one
   worked out from the earlier release installed. A site with 2.3.0 installing 2.5.0 would then
   be refused, as 2.3.0 works out to 2.4.0. Recommended: compare with the newest installed release
   below the file's version, and require at least the level of change the comparison finds, not
   the exact number. A file older than what's installed is compared with the newest release below
   it the same way. A change to T-204's agreed text.
3. **CPU on the free plan**: if the install's request measures over 10 ms, accept it as T-201
   accepted the 83 ms rebuild send (an admin's act, rare), or not.
4. Each check's outcome in a build (the table).
5. A change to the editor's node types can make a platform major (Part 1, the release record).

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
