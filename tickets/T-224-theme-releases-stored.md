---
id: T-224
name: 'A theme stored apart from its releases'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-22
completed: 2026-12-25
related: [T-159, T-160, T-179, T-180, T-181, T-185, T-190, T-201, T-204, T-206]
---

## Who it's for and the problem

T-180's Part 2: the storage T-204 agreed, before the install (T-180's Part 3) is built on it. Today
a theme's ID is one release: the tables hold one version an ID, key a theme's rows by that ID, and
link a child's settings to its parent's part rows. So a second release of a theme can't be
installed beside the first, a child is stranded by a new release of its parent, and nothing works
out or checks a version.

## What it should do

From T-204's "What it should do" and T-180's Part 2: a theme apart from its releases, rows keyed by
a release, a child reading its parent by name; the file's new keys; the comparison that works a
version out; and a hash that says whether two files of one release hold the same contents. Not
here: the install (T-180's Part 3), drafts and publishing (the theme editor), forking, the store
and its accounts (T-160).

## Plan (draft 3, 2026-12-23)

Draft 1 was reviewed by a separate agent (`~/cfp-stack-parked/t224-review/review-1.md`), and draft
2 took its foundational findings and patches. The owner then answered draft 2's questions
(2026-12-22 and 23, marked where each applies). A second review (`~/cfp-stack-parked/t224-review/review-2.md`) found three more
foundational problems, taken here: the hash is of the theme file made from the rows, notes
included; that file is made from rows a plain function makes from a file, without a database; and
the format's hash leaves out the lists of names. And its patches. A third review of draft 3's
changes (`~/cfp-stack-parked/t224-review/review-3.md`) found one more (the migration is made with `pnpm migrate`, as
`pnpm migrate:custom` copies the snapshot before), and patches, taken; findings had turned rare.

### Where things stand

- `themes` is one row a release: `id`, `version`, `name`, `activation_class`, `parent_theme_id`
  (→ `themes`), `sitefreq_range`, `note`, `created_at`, `updated_at`. `parts`, `theme_rules`,
  `theme_settings` and `enabled_themes` are keyed by `theme_id`; the class, made-shape and read
  tables hang off rules and settings.
- A child links to its parent's rows in three places: a setting of the parent's part
  (`theme_settings.part_id`), a read of it (`setting_part_reads.part_id`, stored in the value as
  `{ "part": n }` either way), and a shape joining a property its parent makes
  (`made_property_shapes.setting_id`, the parent's setting).
- The build already works by name: `themePieces` turns rows into names (`whose: 'parent'`), and the
  stylesheet builder finds a parent's part, and the theme whose formula a shape joins, by name among
  the themes that are on. A part the parent lacks is reported ("It reads its parent's part X, which
  Y hasn't"), as is a made property nobody makes ("Neither it nor a parent that's on makes X").
- `loadThemeFile` is the only writer (the seed, and the e2e setup's test theme). It makes the rows
  in plain code, but reads the parent's part ids first, because of those links. `createTheme`,
  `setThemeVersion` and `renameTheme` have no caller; `deleteTheme` (with `getThemeOrThrow`) only
  its test's cases.
- A theme file made again from its rows exists only as a test's helper (`fileOf`, in
  `themeRead.test.mjs`), without notes, which the pieces don't hold.
- Every push to `main` deploys, and T-181 will install "this release's Root and Dark" on the first
  admin visit after a deploy. A release is made only when what themes can use changes (the release
  record's test); Root has changed between releases.
- Live holds only the seeded Root and Dark (T-190).

### 1. The file's new keys (agreed, owner, 2026-12-22)

```json
"id": "01000000-0000-7000-8000-000000000001",
"version": "1.0.0",
"author": "sitefreq",
"parent": { "id": "01000000-0000-7000-8000-000000000000", "versions": "^2.131.0" }
```

- **`id`** names the theme, the same in every release.
- **`version`**: a release version, `MAJOR.MINOR.PATCH`, from 1.0.0, as semver writes one (one
  pattern, which the published schema holds, shared with the release record). Worked out, never
  chosen (3).
- **`author`**: the theme's author, the store account that releases it, as npm's and VS Code's
  publisher names (lower-case letters, digits and hyphens). Left out: a site's own theme. Root and
  Dark say `sitefreq`. It belongs to the theme, not a release (owner): a fork is a new theme, with
  its own author. So it's stored on the theme and left out of the file hash; a site's own theme
  given an author when it's first released changes no release. The install refuses a file whose
  author differs from the installed theme's (T-180's Part 3).
- **`parent`** becomes the parent's ID and the versions it works with, in npm's range form; one
  form only, `^X.Y.Z`, as `engines` has only `>=X.Y.Z` (T-206), since the app writes it. The
  parent itself belongs to the theme, as the author does, and never changes (owner, 2026-12-24): a
  main theme can't become a child or a child a main theme, so a child whose parent was a main theme
  when it was installed can't turn three levels deep. One built on another parent is a new theme.
  The install refuses a file whose parent differs from the installed theme's (T-180's Part 3).
- **Not yet: a fork's `madeFrom`** (T-204's note of the theme and version a fork was made from). No
  fork exists until the theme editor, and an optional key added then only adds to the format (a
  minor), so it waits for its first case.

**The format change is a release the release command must see.** Each form refuses the other (the
schema is strict), and the release command compares only names, grammar, defaults and places. So
the release record gains a hash of the format: the published file schema made with every list the
record holds in its own right left out (the names of each kind, the composite tokens' roles,
css-tree's named colours), and its descriptions and examples, so a change to a list counts once, as
the list's. A change to
the format then fails the record's test until a release, and `pnpm sitefreq:release` takes
`--format adds|takes-away` as it takes `--grammar`. This change is released with
`--format takes-away`: under T-206's rule the platform, the spec and the last change for themes all
become 3.0.0. It goes out in the same push as the code that reads the new keys, so no deploy ships
the new format as 2.0.0. No theme file outside the repo has the old form (no store yet).

### 2. The tables

| Table                                    | One row is                                    | Change                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `themes`                                 | a theme                                       | `id`, `author` (blank: none, a site's own), `parent_theme_id` → `themes` (indexed; blank: a main theme; fixed for the theme's life, 1) and `created_at`. Its other columns move to its releases; `updated_at` goes, as a release is never edited                                                                           |
| `theme_releases` (new)                   | one installed release                         | `id` (a UUID chosen in code, as rows point at it in one batch), `theme_id` → `themes`, cascade; `version`, `name`, `activation_class`, `parent_versions` (blank: a main theme's), `sitefreq_range`, `note`, `created_at`. Unique (`theme_id`, `version`); unique (`theme_id`, `id`) for the list's pair key                |
| `enabled_themes`                         | a theme that's on                             | `theme_id`, `release_id`, `position`; (`theme_id`, `release_id`) → `theme_releases`; unique `theme_id`, so one release a theme is on. Three values a theme in its one insert, so at most 33 themes on (D1's 100 values a query)                                                                                            |
| `parts`, `theme_rules`, `theme_settings` | as today                                      | `theme_id` becomes `release_id` → `theme_releases`, cascade, with every unique index and pair key that named it. `parts` gains unique (`release_id`, `id`)                                                                                                                                                                 |
| `theme_settings`                         | as today                                      | `part_id` is its own release's part only: (`release_id`, `part_id`) → `parts` (`release_id`, `id`). A fifth target, `parent_part`, the parent's part by name: the one table with blanks by kind (T-185's one exception) now has five targets, and its `CHECK` counts five; unique per release and per shape, as the others |
| `setting_parent_part_reads` (new)        | a numbered read of the parent's part          | `setting_id`, `number`, `part_name`; as the other read tables, with no key on the name                                                                                                                                                                                                                                     |
| `made_property_shapes`                   | a shape joining its own theme's made property | as today, but the setting it points at is its own release's only                                                                                                                                                                                                                                                           |
| `parent_made_property_shapes` (new)      | a shape joining its parent's made property    | `rule_id` → `theme_rules`, cascade; `property` → `css_properties` (indexed); key (`rule_id`, `property`). By name, no link to the parent's setting                                                                                                                                                                         |

The parent is named by its theme's ID, not a release's: a child stays on whichever release of its
parent is on, within its range, and any release of the parent can be deleted while off. A parent
theme with a child installed can't be deleted (the key), as today.

**A read of the parent's part** is stored in the value as `{ "parentPart": n }`, numbered within its
own kind from 1 as tokens and spec parts are, its row in `setting_parent_part_reads`. The table
keeps one rule for every read (the value holds numbers, the rows names), so the check of what the
tables store rewrites it as it does the others. T-185's "A stored value" line ("told apart again on
export by the part's theme") and its "one exception" line change with this.

**A theme's own links keep their keys; its parent's are by name** (owner, 2026-12-22): a theme's own
part settings, part reads and made-property joins point at its own release's rows, as today; its
parent's are names, in a table of their own for reads and joins, and the fifth target above for
settings. What the database stops refusing is only T-204's agreed trade: a child's setting, read or
join of something its parent lacks. The build reports it, and the install's one reading refuses it
(T-180's "To settle in Part 3"). Three rules span tables no key can join, so the check of what the
tables store holds them: a release names its parent's versions just when its theme has a parent, an own link is to its own release's row (read and join rows have no
release column), and a shape joins a property once across both join tables.

### 3. Rows without a database, the file made from them, and what's worked out from it

A release's file isn't stored (Root's is 208 KB, over D1's statement limit). The file a draft
patches, an export gives, and the hash is taken from is the one made from its rows, which keep no
order of rules or classes and fill defaults (`keyboardFocus: false` and none are one row). Two plain
functions, which an admin's browser runs too:

- **A file's rows** (`themeRowsOf`, a name for the owner): today's row-making in `loadThemeFile`,
  apart from the write, and needing no parent read now a child names its parent's parts. It fills
  the plain-rows shape `readThemeRows` returns (5), which holds only the columns the pieces read (no
  stamps), so the build's reading of a file and of the
  database is one (T-180's "The one reading", brought forward from Part 3). It lives in a module
  that doesn't import the database. Checked both ways: the exact rows it makes from Root and Dark
  are the rows `readThemeRows` gives back after they're written. What can't become rows throws: a
  read or setting of a part the theme lacks, `makes` with no maker in the theme (a child's goes to
  the parent's join table by name), and a shape twice, which it checks by shape key itself rather
  than leaving to the database's unique index. Part 3 turns those into findings.
- **The file made from rows** (`themeFileOf`, a name for the owner): the test's `fileOf` moved into
  code, through `themePieces`, with notes, which the pieces gain (the build ignores them). Rules
  in shape-key order, classes and `makes` sorted, defaults left out.

From that file:

- **The file hash**: SHA-256 of the file made from the rows, less `version`, `author` and
  `$schema`, in RFC 8785's form (keys sorted, one number form, no spaces) through `canonicalize` and
  Web Crypto. Maps are keyed by name, so key order never counts, and a note edit does. It says whether
  anything changed since a release; the install goes by ID and version alone (owner, 2026-12-24). Kept in the release record only: the database stored it too until nothing read it (owner,
  2026-12-24).
  (`stylesheetHash` is SHA-1, for a cache tag; this one is for identity.)
- **What others rely on** (`ThemeInterface`): the class, the parts (each with its type, whether it
  passes down, and whether it's a formula part) and the properties it makes.
- **`releaseLevel(before, after)`**: T-204's rules exactly. Major: a part or made property gone, a
  part's type or passing down changed, a part changed between a default and a formula, the class
  changed. Minor: a part or made property added. Patch: the hash differs, nothing else. None: the
  same hash. A rename is a removal and an addition. The next version is semver's `inc` of the
  earlier one at that level.

### 4. The platform's own themes are versioned by the platform's releases (agreed, owner, 2026-12-22)

What each deploy ships must have a version of its own: T-181 installs Root and Dark by ID and
version after each deploy, and an ID and version already installed is left as it is. So a
change to Root's or Dark's contents is a change to the release, as a change to what themes can use
already is:

- The release record (`api/last-release.json`) gains each platform theme's ID, version, contents
  hash and interface, and the format's hash (1); this release's record (`thisRelease`) works them
  out from the committed files, so it becomes async (the hash). The record's test then fails on any
  edit to Root or Dark until a release.
- The rules go in one async function beside `nextRelease`, called after it with its result, working
  on theme file objects, so the tests cover them on made-up files and the command's script only
  reads and writes: each changed theme's version worked out from its record entry; Dark's
  `parent.versions` rewritten only when Dark changes for a reason of its own or Root's new version
  leaves Dark's range (a major of Root), as the app writes a child's range when the child is
  published, not the parent; a theme with no entry yet keeps its file's version.
- `pnpm sitefreq:release` (renamed from `pnpm release`, owner, 2026-12-23) first writes each
  platform theme's `engines.sitefreq` as `>=` the new last change for themes when it rises, then
  works out the versions and hashes, and writes them. The record's test already asks the platform's
  themes to state at least the last change (raised by hand today); written in the release, a release
  that raises it needs no second release after it.
- The 2.0.0 record had no theme entries or format hash. The record's schema requires both, so the
  command reads a record from 3.0.0 on only; the 3.0.0 record, made in this change, has both.
- Root keeps 2.131.0 and Dark 1.0.0 as their first entries.
- The cost: a Root or Dark edit is a platform release (at least a patch) before it's pushed. T-204's
  "Root and Dark change under their IDs and versions as today" until the store is read as "under
  their IDs"; T-204 gets a line saying so.

### 5. Code

- **`loadThemeFile`**: the rows from `themeRowsOf`, then one batch: the
  theme row with its author and parent, ignoring a repeat (a differing one is the install's refusal,
  Part 3), the release, its rows. It returns the release's id. It stays the seed's until T-180's Part 3
  replaces it.
- **`readThemeRows`** takes release ids and selects plain table rows, with the joins done in code.
  `storedCheck` reads through it too, rather than its own join of the tables.
  **`themePieces`** takes release ids; its record gains the release's id, `author`,
  `parentVersions` and notes, and keeps the theme's `id`, which `parent` names, so the builder's
  matching by ID is unchanged. A stored value's reads gain `parentPart` (`readsOfSettings`: part
  reads are own only, parent reads their own list); `schemaOfSetting` gives a rule's
  `parent_part` setting the clearable schema, as it does `part_id`'s; `FindPart`'s parent side gives
  the name.
- **`setEnabledThemes`** takes release ids, and refuses: two releases of one theme; a child whose
  parent isn't on before it (as today), or whose parent's release that's on is outside its range
  (semver's `satisfies`), naming both versions. `listEnabledThemes` returns each release's id,
  theme id, version and class; the design's reads (`siteDesign.ts`: the rebuild's input) read
  releases.
- **Unused theme functions go**: `createTheme`, `setThemeVersion`, `renameTheme`, `deleteTheme`,
  `getThemeOrThrow` and `getTheme` (left with no caller), and `deleteTheme`'s test cases. T-180's
  Part 3 removes the first three anyway; deleting a release comes with a caller.
- **Made from the schema, not typed**: the seed command's list of tables and their insert order
  (`scripts/seed.mjs`) and the live check's list (`scripts/checkThemes.mjs`) are hand lists today
  that would each need the new tables; each is made from the schema's tables, or checked against it
  both ways. The seed command's list of themes by version (`THEMES_BY_VERSION`, run on live before
  seeding) reads releases.
- **Also changed**: the seed's wipe (`themes` cascades to its releases); `storedCheck` (its three new
  rules, 2); the e2e setup's test theme (`client/e2e/globalSetup.ts`, its `parent` as the new form
  from Root's returned id and version) and `stylesheetRebuild.spec.ts`'s class on the release; test
  fixtures with `parent` as a string (`stylesheetPass`, `themeRead`, `themePartsCss`), which only
  fail when run; the tests' raw SQL on `theme_id` (`stylesheetPass`, `storedCheck`, `themeRead`,
  `enabledThemes`).
- **The rename** everywhere the command is named: the package scripts, `README.md`,
  `docs/themes.md`, `version.ts`, `releaseRecord.ts`, `release.ts` and its usage line, the record
  test's message, T-181.
- **Docs**: `docs/themes.md` (the file's keys, versions, `--format`),
  `docs/design-system/maintainers/how-its-built.md` (what `setEnabledThemes` refuses),
  `docs/database.md`'s citation of `parts.themeId`, the schema's comments that become untrue,
  `theme.schema.json` regenerated; the authors' doc T-204 asks for waits for the install.

### 6. Live

The migration is drizzle-kit's own, made with `pnpm migrate` from the schema (owner, 2026-12-23:
migrations come from the schema). By hand, only: statements first that empty the theme rows
(`enabled_themes`, then `themes`, which cascades to the rest), so drizzle-kit's table rebuilds run on
empty tables, and on D1 nothing cascades from a dropped table or fails on a new required column with
nothing to copy into it; the `NOT NULL` drizzle-kit 1.0 leaves off a text primary key; each
unique index another table's key points at moved to just after its table; and the closing design save. Live holds only the seeded Root and Dark, which the seed reloads; the
database's copy of the names isn't touched. drizzle-kit's questions (is each new table or column a rename?) are answered by its own `--hints`, each
"create", so no one answers in a terminal; generating a migration is a developer's step, and a site
only applies the committed files. The closing design save keeps
`WHERE EXISTS (SELECT 1 FROM themes)`, which saves nothing on the emptied `themes`; that's right, as
clearing the stamp would make the running code rebuild from tables it can't read. Checked: the
migrations from the first make the tables the code's queries use (the tests), and this one, on a
database seeded the old way, leaves the theme tables empty without an error.

Then the push, then `seed:live` as soon as the deploy is live (T-190's order), each with the owner's
go-ahead and "Applying a migration on live"'s checks. Live holds only the seeded themes, so nothing
is kept. Visitors keep the stored stylesheet throughout. Between the push and the seed, an admin
page's rebuild finds no theme on and stores a stop that calls itself a bug in Sitefreq, until the
seed's save ends it (accepted, owner, 2026-12-23). Going back is the Time Travel bookmark with the
push reverted, as the new code reads only the new tables.

### Checks

- The stylesheet the new tables build from today's Root and Dark is byte for byte the one today's
  code builds from them (not live's stored one: live's Root may be older), and the check of what the
  tables store is clean.
- `themeRowsOf` both ways: the exact rows it makes from Root and Dark are the rows read back after
  they're written; a shape twice throws.
- `themeFileOf`: Root and Dark come back as their files, rule order aside, notes included.
- The hash: the same for a file reordered (keys, rules, classes); another for a changed value and
  for a changed note. (A file can't write a default out: its flags are `true` or left out.)
- `releaseLevel`: each of T-204's cases, one test each; none for the same hash.
- The release rules on made-up files: a Root patch leaves Dark alone; a Root major rewrites Dark's
  range and raises Dark; Dark's own change writes `^` Root's version; no entry keeps the file's
  version; a rising last change writes `engines` first.
- The record's test: an edit to Root fails it until a release; a change to the format likewise, and
  a change to a list of names alone doesn't count as one.
- A parent's part read stored as `{ "parentPart": n }` and read back, and a rule's cleared parent
  part.
- `makes` stored in the own join table when the child makes the property itself, in the parent's
  when not.
- The stored check's new rules: a parent's versions without a parent, and the other way; a part read or own join pointing at another release's row; a
  property joined in both join tables.
- `setEnabledThemes`: two releases of one theme refused; a child outside its parent's range refused;
  a parent's release swapped for another in range.
- Two releases of one theme installed side by side, one on.
- The migration on a database seeded the old way (6).

### Accepted limits

- A theme row whose last release is deleted stays, with none (nothing deletes a release yet).
- The build doesn't check a child's range against the parent's release that's on: the enabled list,
  its one writer, refuses it.
- The parent's range has one form, `^X.Y.Z`.
- A change in code to the file made from rows changes the record's hash of Root and Dark; with
  the file's form fixed, that comes only with a format change. Root and Dark are raised by the
  record's test.
- A change of Root's or Dark's author isn't caught by the record (it's outside the hash).
- Between the migration and the push, a rebuild by the running code fails the same way, until the
  seed: after a design save (the collapse widths), or on an admin's visit when the stylesheet stored
  is an older build's.
- Between the push and the seed, an older deployment's preview fails its rebuild.
- A format rule held only in a refinement (the safety limit, a part's type) isn't in the format's
  hash; a zod upgrade that changes the published schema's output asks for a `--format adds`
  release.
- A change to `themeFileOf`'s order of rules moves the paths of drafts' patches (none exist yet).

### For the owner

All of draft 2's points are answered (marked above), and draft 3's names `themeRowsOf` and
`themeFileOf` agreed (owner, 2026-12-23). The hash is `themeFileHash`, kept in the release record as `fileHash` (owner,
2026-12-23: "contents" didn't say what was hashed, and "release" beside the platform's release code
could mean a Sitefreq release).

### Order

1. The file's keys, the tables, `themeRowsOf`, `themeFileOf`, the hash and the code that reads and
   writes them (1, 2, 3, 5), checked byte for byte.
2. The interface, `releaseLevel`, the record and the release command with its rename (3, 4, 1's
   `--format`); released as 3.0.0. Steps 1 and 2 go out in one push.
3. Live (6).

## Progress

- Steps 1 and 2 built and reviewed, 2026-12-24. Two full reviews and one of the last changes (the
  parent moved to the theme, the stored hash dropped), each by a separate agent; every finding fixed
  but one that was wrong. The stylesheet built from the seed is byte for byte main's (221,681
  characters). The migration ran cleanly on real D1 (empty) and on copies of local databases seeded
  the old way. Next: the live steps (6).
- Brought up to date with main's 6ee7f65b (Sitefreq 2.1.0: the accent, Lilac, the theme states page, Root's contrast), 2026-12-25.
  Its migration moved after the accent's. A release's `name` column is 64 characters, not 256: a sensible name, set
  before the table is made, as changing it later rebuilds the table. Somefreq's Lilac is in the new format, as
  1.0.0 (it was 0.2.0, and releases start at 1.0.0). Dark works with Root from 2.135.0, whose new part it sets. The stylesheet is still byte for byte main's, from the seed and
  with Lilac on (243,476 and 249,428 characters).
- **Live, 2026-12-25** (7edccfeb), after a separate agent reviewed what moving it to today's main had changed: no
  problems. All 1,490 browser checks passed. Live's stylesheet is byte for byte what it was, before and after an
  admin's rebuild. One thing "Accepted limits" had wrong: between the migration and the push, a rebuild by the running
  code stores no stop; its read fails, and an admin is told the stylesheet couldn't be updated.
