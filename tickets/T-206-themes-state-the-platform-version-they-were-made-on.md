---
id: T-206
name: Themes state the platform version they were made on, and an update keeps what still works
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-19
completed: 2026-12-21
related: [T-162, T-177, T-179, T-180, T-181, T-201, T-204, T-208, T-209, T-227]
---

## Who it's for and the problem

Site owners who use a theme someone else made, and the theme's author.

A theme is made with the platform, but once saved it lives in the site's database. A platform
release is checked only against the themes that ship with it, never against the themes saved on
every site. So a release that changes the design system in a way that breaks themes (a class
removed or renamed, a value rule tightened) can break a theme saved months earlier on someone
else's site.

T-201's rebuild after an update shows it (review 3, item 2,
`~/cfp-stack-parked/t201-review/review-3-code-2026-12-19.md`): the builder reads each theme back
through the whole theme format, so one rule naming a class the running code no longer has stops
the whole rebuild ("…, as the tables hold it, isn't a theme file"). Every admin visit then fails,
and visitors keep the previous release's stylesheet. Shown on 2026-12-19 with a seeded theme whose
rule named a class only the database's copy of the class list still had. It can't happen yet:
today a site has only the platform's own themes, and the tests load them through the same check,
so a release that broke them fails its own tests. It can once sites install their own (T-180).

## What it should do

Agreed with the owner, 2026-12-20, after three plan reviews and a trial
(`~/cfp-stack-parked/t206-review/`, `~/cfp-stack-parked/t206-trial/`). Keeping a theme working on
a new platform is its author's job; the platform never rewrites a saved theme and never freezes a
site over one. Browsers solved the same problem for CSS: a line the browser can't read is dropped,
and the rest applies. So Sitefreq keeps everything it can still write, warns about what the
release doesn't support, and leaves out only what it can't write, leaving the rest to the browser
(T-201's "New input is refused, a build warns"). Two designs came first. Leaving whole themes out
froze nearly every customised site on every break (review 2; an edited Root is the site's own copy,
T-204). Leaving out whatever the release refused cost Root its buttons, fields and chips over one
unit every current browser reads (the trial).

- **A theme states the platform version it was made on**, as `engines: { "sitefreq": ">=1.4.0" }`
  (npm's field and form; only that form, 1.0.0 or later, on every theme), written at publish
  (T-204). Android apps state the version they were built for the same way (`targetSdkVersion`).
  The theme file's `format` field goes: the stated version says which platform made it. Install
  reads it (below), and so does the advice after a rollback. Whether a theme works is the build's
  check of what the theme holds, never its version, so the version changes only when the theme is
  published, as an installed release never changes (T-204).
- **The platform states the last version that changed what themes can use**: raised when a name of
  any kind a theme can use (the record's list of kinds, Plan, step 1) is removed, or when an update
  of css-tree or mdn-data takes something away from what a property themes can use accepts.
  Install reads it (below), and the tests check it rises (Plan, step 1). The platform's own
  version is ordinary semver; this number rising is a major of the platform and of the spec.
- **A name is deprecated for at least one release before it's removed**, as semver's FAQ advises.
  It keeps working, every build warns about each use, the editor stops offering it, and the
  published schema marks it with JSON Schema's own `deprecated` keyword, which a code editor shows
  struck through. Removing it is a later major. A rename is the new name added and the old one
  deprecated, and so is a new meaning: a name's meaning never changes, as CSS never changes what an
  existing property or keyword does (owner, 2026-12-20). So an author gets at least one release of
  warnings before a removal leaves anything of theirs out.
- **After an update, the build's warnings say what affects each theme, and nothing else does.** As
  a meaning never changes, no warnings means the theme works with the release, so there's no
  warning for a theme's version, nor anything to confirm (owner, 2026-12-20). When a theme has
  warnings and a newer installed release of it exists, the warnings offer to switch to it (a
  publish). The platform's own themes' new releases come with the update (T-204), and the first
  admin visit after a deploy installs them (T-181), so Root always has one. Before any update, the
  admin sees the warnings the new release's build would add, with any newer release of those
  themes, installed or coming with the update, and the choice to stop; no new warnings, no notice.
  It's a command today, and the admin screens later, the main way, as in WordPress (T-162; owner,
  2026-12-20). Ghost checks a theme against a new major before updating the same way. A site
  deployed from a push, as Somefreq is, can't be stopped, so it's told on the first admin visit.
  After a rollback, a theme newer than the platform gets its own advice: update the platform
  again, or switch to the theme's older release.
- **Every build keeps what it can still write, and warns about the rest.** Each piece of each
  theme that's on is checked on its own against every check install runs (T-180's included), so
  one failure never hides another, and each finding is a warning naming the piece:
    - **Kept**: what the release doesn't support but Sitefreq can still write, such as a
      property, unit, function, element or colour space it no longer has, a deprecated name, or
      a value that no longer fits its property by CSS's own definitions (css-tree), which is how
      keywords are checked: Sitefreq keeps no keyword list. A part's type is kept too, as it's
      never written. It's written as stored, and a browser that can't read it drops that line, as
      it would anyway. So is a rule whose selector Sitefreq can't fit to the blocks components
      draw: today only the browser's console says so (review 4, item 7).
    - **Left out**, at the smallest level that holds it: what Sitefreq can't write. That's a
      piece naming a class, token, spec part, decoration or composite token's part the release
      doesn't have (Sitefreq writes each from what the spec says about it: a class's place in the
      cascade, how a token is read, whether a spec part stays on its own box, the line that gives
      a decoration its box's parts, a composite token's shape), a read of a part or made property
      that no theme that's on provides, a part whose formula can't be written (with what reads
      it), and rows that don't make the piece at all. A spec part kept without its rule would
      spread into boxes the author never styled (the trial; owner, 2026-12-20). Every kind of name
      has its outcome in one table in the code, so a new kind can't be added without one (review
      4, item 3). A rule naming a removed class goes whole, never the class alone, which would
      widen it (`.sf-card.sf-old` becoming every card). A setting that sets or reads a removed
      token or spec part goes alone, and a part whose default can't be written loses only the
      default. A theme that isn't the main theme goes whole only when its rows don't make a
      theme, and takes its children with it, in one warning, as a child can't work without its
      parent. The main theme, which styles the whole site, is never left out whole.
    - **Never written**: anything that would load something from elsewhere: `url()` or `src()`
      in any case, or an address as text in `image()` or `image-set()`, or a read there, which
      could hold one (a gradient does what a colour token there would; owner, 2026-12-21). A
      safety check is never
      only a warning. It comes with this ticket, in the one walk over a value that the file's
      check and every build share, as reading a function's name by its shape would otherwise let
      `url()` through; install (T-180) adds refusing the whole file (review 4, item 2).

    This holds for every build (a rebuild, a publish, a preview, a command), as all read the design
    one way.

- **The main theme is the first in the list, and never has a parent.** A child only adds to its
  parent: its look is mostly the parent's rules, which apply only inside the parent's area, so a
  child first would lose nearly all of it. The list refuses a child placed before its parent;
  today it checks only that the parent is on somewhere, and a test puts Dark first (review 3; owner,
  2026-12-20). A site dark by default keeps Root first and puts Dark's class on the page.
- **The stops:** a main theme damaged in the database, its class or parent unreadable (a damaged
  `engines` is only a warning, as no build reads it, and gets no rollback advice);
  and a stylesheet over the most that's stored (1 MB; Root and Dark are 224 KB), whose message
  says to turn some themes off (review 4, items 6 and 9). Then nothing is rebuilt, visitors keep
  the stored stylesheet, and admins are told. A damaged piece inside a theme is only left out, as
  on any build. The command that checks a site's database (`themes:check:local`, `:live`) keeps
  "damaged" for what it holds wrongly, not what the release no longer supports.
- **A bug in Sitefreq stops the build too**, as a compiler stops on its own internal error rather
  than give output it can't vouch for: a bug can hit every piece, and leaving them out would
  serve visitors a stylesheet with almost nothing in it. The builder throws its own kind of error
  for what's the theme's fault, so anything else thrown is Sitefreq's; a theme problem it doesn't
  yet know as one stops the build, the safe side, until a release names it. Visitors keep the
  last good stylesheet; admins are asked to report it. Rare: the tests build Root and Dark with
  no warnings, and a bug is fixed by a release and a rebuild (T-201; review 3; owner, 2026-12-20).
- **A stop is stored, so it isn't tried again on every admin page.** Otherwise the old stamp makes
  every admin page ask again, and the server sends the whole design each time (about 600 KB,
  83 ms of CPU on live, over the free plan's 10 ms), failing again. The browser stores "the build
  for this release stopped: why" as a small design save; "is a rebuild due?" answers with it, and
  the design isn't sent again until the design or the release changes (review 3; owner,
  2026-12-20: a design choice the plan review checks carefully).
- **A token the spec adds comes with a default value**, chosen with common sense, used where the
  main theme doesn't set it, or its value is left out (it reads a token since removed), so its
  classes exist and the editor offers them (review 4, item 5). A main theme need only set the
  tokens without a default (T-180's check). Agreed (2026-12-19) over naming an existing token to
  start from: a value works for a token with no counterpart too.
- **A theme can be opened and fixed whatever the release thinks of it.** Opening reads it the same
  way and shows its own pieces' warnings against this release. Whether a child fits its parent
  isn't checked there: the child states the parent releases it works with (T-204), its author
  checks that, and a parent's release that removes a part is a major, outside the child's range
  (review 3; owner, 2026-12-20: no build of a theme that's off). What's kept stays, shown with its
  warning, until the author changes it; for anything new the editor offers only what the release
  supports. What can't be written is listed, and publishing leaves it out once the admin has seen
  the list. A draft's change that no longer applies is skipped and listed (T-204).
- **Installing a theme made on a newer platform is refused**, checked before anything else, with
  a message: "This theme needs Sitefreq 1.9 or later. Update the platform, then install it." It
  may name things this platform doesn't know, which the database can't store, so installing it
  off to switch on later would work for some themes and not others. VS Code refuses an extension
  that needs a newer editor the same way (owner, 2026-12-20).
- **Installing a theme made before the last change to what themes can use** shows the warnings a
  build would give, and installs it once the admin confirms, keeping and leaving out as for themes
  already installed (owner, 2026-12-20; T-180). Built by T-227; until then the install refuses
  one, saying installing it comes later (owner, 2026-12-23). A theme made on or after that release
  that fails one of install's checks that protect the site (what's broken or unsafe) is a broken
  file and is refused whole (T-180); a tidiness finding, such as a made property that styles
  nothing, is a warning at install and flagged at release (owner, 2026-12-24). Every change that
  takes something away raises that number, css-tree's included (review 3; owner, 2026-12-20).
- **The database's copy of the spec's names keeps every name a release has had**: an update only
  adds. A theme made on an older platform keeps what it can still write, a property since removed
  included, so the copy must hold it whether or not another theme on the site still uses it.
  Nothing reads the copy but the database's own checks; the editor and the build use the code's
  names. Only migrations write it, the class list included: they're data every site needs, which
  belongs in migrations, as Django advises. The reset leaves it alone (review 4, item 4; owner,
  2026-12-20).
- **Any change to the names a theme can use is a release**: the record of the last release (Plan,
  step 1) must equal the code's names both ways, so a theme published between releases never
  states a version that lacks names it uses.
- Must be done before sites can install their own themes (T-180).

### Accepted limits

- After an update, a theme made before a removal loses the pieces naming what was removed, each
  named, until its author ships a release; it had at least a release of warnings while the name
  was deprecated. An admin can switch to another theme or turn a child off.
- What's kept is no longer promised: it may not suit the platform's new CSS, and a browser may
  drop it. Its warning stays until the theme changes.
- A new token's default may not suit an older theme's look (a light default in a dark theme)
  until the theme sets it. The platform's own CSS and components read tokens too.
- A meaning changed by mistake isn't warned about: no check can see a meaning, so review keeps
  the rule.
- A site on an older platform can't install a theme made on a newer one until it updates, as with
  VS Code and Ghost.
- After a rollback, a theme stored by the newer platform may hold what the older one can't read (a
  rule's relation or a class's wearer it doesn't know), and the build may widen that rule without
  a warning. Rolling back the platform means rolling back its themes too; rows damaged in the
  database are broken anyway, and the database check finds them. Likewise a setting pointing at
  a part of a theme that is neither its own nor its parent is read as its parent's part of that
  name (review 5, item 3; owner, 2026-12-21: no code for it).
- Dragging the colour tool's alpha slider off a deprecated step the block wears jumps the handle
  once: the step leaves the choices, so the slider has one position fewer. The step let go on is
  the one set (review 7, item 3; owner, 2026-12-21: no code for it).

## Progress

2026-12-21: all ten build steps are built, uncommitted, with Root, Dark and the e2e theme building
the same stylesheet and token list as before. Code review 5
(`~/cfp-stack-parked/t206-review/review-5-code-2026-12-20.md`): 14 findings, all real; every fix
agreed with the owner is in, item 3 is an accepted limit (above), and the deprecated mark sits on
each spec entry or, for a list of plain names, in a list beside it that names only its names
(owner, 2026-12-21). The token list the editor reads says which tokens are deprecated, added when
it's read, so a list stored by the release before still reads. Review 6 (the fixes) is acted on.
Every editor tool takes its choices from the token store, which shows a deprecated token only
where it's worn, marked (owner, 2026-12-21); review 7 of that is settled, and T-209 (their order)
is done. A last review (8) of everything since review 5's state is settled.

2026-12-21: live. The three migrations were applied on live before the push (row counts unchanged,
foreign keys and the theme tables clean), then the push deployed it; the first admin visit
installed Root and Dark and rebuilt the stylesheet with no warnings, the same lines as before with
4 rules reordered. Handover: `~/cfp-stack-parked/t206-build/HANDOVER.md`.

## Plan

Waits on unbuilt work, as a line in that ticket: publish writes `engines`, the platform's themes'
releases, offering a newer release, opening a theme to fix it, a draft's skipped changes (T-204);
install's refusal and its list to confirm, its checks written to check one piece at a time so
every build runs them too, and the main theme's token check (T-180); the notice
before an update (T-162); the release's names by its migration, and the first admin visit after a
deploy installing the platform's new theme releases (T-181).

1. **Versions and the record.** The platform has one version, shared by its packages (as Vue's
   and Angular's are) and read from one place by the server and the browser's builder, from
   1.0.0. The design system isn't one of them: it will be its own repo, so it keeps its own
   version, the spec's, a number it exports. A committed record of the last release holds both,
   the last version that changed what themes can use, which names are deprecated, which tokens
   have defaults, the published schema (every list a theme file names from: classes, tokens,
   properties, elements, spec parts, decorations, a composite token's parts, units, colour spaces,
   functions, part types; this is the one list of kinds the code and this ticket use) and
   css-tree's rules for each property themes can use. A release command raises the
   versions and rewrites it. An update of css-tree or mdn-data changes the record only when it
   changes something of ours: then the test shows exactly which rules, and one that takes
   something away is a major, like a removed class; an addition isn't. Not every update a major:
   ESLint's css-tree, which we use, released 33 times and mdn-data 52 times since 2024, and each
   major warns on every older theme (owner, 2026-12-20). The tests, run with the others, fail when
   the code's lists or css-tree's rules differ from the record (any change is a release); when a
   name has gone that the record didn't mark
   deprecated, or the last-change number, the spec's major and the platform's major haven't all
   risen; when a token added since has no default or one loses it; and when the platform's own
   fixed CSS reads a token or spec part the spec doesn't have (the trial: a removed token left the
   page background unset, with no warning, as it's no theme's fault); and when building Root and
   Dark gives any warning, as a build carries on where a broken theme once failed the tests (the
   seed and the commands treat such a warning as an error too). A deprecated name is marked in the
   spec's own lists, which the editor, the published schema and the build read.
2. **`engines` in the theme format** (T-179), `format` dropped, stored in a new required column
   on `themes`, added in place with `>=1.0.0` for the themes already stored, as SQLite adds a
   required column only with a default (a migration, applied on live with the owner's go-ahead;
   review 4, item 10). Root and Dark are edited in the repo, so the command that works out their
   version writes it (T-204); until then it's set by hand.
3. **The design is read one way for every build**, with each theme's stated version for the
   advice after a rollback. Saving the list refuses a child before its parent, and the test that
   puts Dark first changes to check that refusal.
4. **The build checks each piece on its own, and keeps what it can write.** The read holds each
   piece as stored, so the builder writes what the release's own types no longer name (a unit it
   doesn't list). The theme file's schema checks each name in two steps, its shape and then
   whether the release has it, so a build can read a piece the release doesn't name; install and
   the editor still refuse on either (the trial: a second, looser copy of the schema is more than
   TypeScript can type; owner, 2026-12-20, a foundation to build back on). As a result an unknown
   name is reported only once the file's shape is right, and the code's type for an element is
   text; a narrower type can come back later. With names in two steps, zod reports every name the
   release hasn't at its path and still runs the rule and file checks; only a wrong shape or a
   refused map key hides others (review 4, item 8, tried with zod 4.6.5). Each piece still goes
   through every check install runs on its own, as a build needs each piece by itself to write
   it. What can't be written is left out at the smallest level (a setting, a part's default, a
   rule, a non-main theme), and an emptied rule with it.
   **One pass, as a browser reads CSS:** the builder writes each piece once, in the order pieces
   depend on each other, and leaves out the one that fails as it goes, so a piece left out
   because another was is found in the same pass. The order is by stage across every theme
   that's on, in the list's order within a stage: the themes' records, tokens (then the defaults,
   step 5), parts, children's theme-wide values, part defaults and formulas, made properties'
   formulas, rules. Not theme by theme: a parent's rules fall back to a child's theme-wide values
   (Root's tinted rules read Dark's base colour, 10 times), so they can be written only once those
   are checked (review 4, item 1). Parts and values outside rules are pieces too (a theme's
   tokens, a child's values for its parent's parts), so none of them can stop the build. The
   builder's own refusals are an error of their own kind, so the build leaves out exactly the
   piece that failed. Of a theme's two rules for one selector, the later is left out. The pass
   gives the stylesheet, the editor's token list and the warnings together. The trial checked
   each piece alone in a loop and then built again (each piece written at least twice, each
   setting read twice; 19 ms against today's 11 ms): it proved the behaviour, not the shape
   (owner, 2026-12-20). The trial removed a class, a token and a unit (the first two left out, the
   unit kept), and a property, an element, a function, a spec part and a keyword: the first three
   were kept; the spec part was kept too, which showed it spreading, so it's now left out (never
   run); the keyword changed nothing and wasn't warned about, as keywords wait for css-tree's
   check (T-180). A decoration, a colour space, a composite token's part, a part's type, a
   deprecated name and a formula that can't be written were never tried. So each kind's outcome
   is tested in the real code, one test per kind, each shown failing before its rule exists. The
   check that a value fits its property, with a sample of the right type in place of each read (a
   value reading a token or part can't be checked as written), comes with install (T-180), and
   every build runs it from then: about 10 ms a build in the trial, accepted as it runs in the
   admin's browser, and each distinct property and value is checked once, as most repeat (review
   4, item 11). Its warnings are only as current as css-tree's copy of CSS: a value browsers
   learnt first is warned about, and kept. A floor for newer features is T-208.
   Build warnings are stored with the stylesheet, grouped by theme and by what isn't supported
   (many settings using one unit are one line), each naming the piece with a count of the rules
   that read it, not the rules themselves ("the part surface-color's default (14 rules read
   it)"; owner, 2026-12-20: the cause is what the author fixes), and shown on every admin visit
   until the design changes, as only a build finds them. Their size is bounded within one
   database write whatever a theme holds by capping the examples under a cause ("…and 9 more")
   and storing the warnings up to 64 KB, with a count of the rest ("and 12 more warnings"), which
   the store checks too (review 5, item 7; review 6). A piece left out says only
   why it went, as its other problems show once it's back and the theme file's check lists them
   all (review 5, item 5; owner, 2026-12-21); an emptied rule is a warning of its own, a value
   that would load from elsewhere is listed once (never written), and a function's name is matched
   in any case (`URL()` too). All of it runs in the admin's browser, once a deploy; the server's
   share doesn't change. Tests cover what the trial never ran, with
   broken rows in a test database: a child theme left out whole, each stop, a piece left out
   because another was, and each kind of removed name (owner, 2026-12-20).
5. **Token defaults** fill the main theme's tokens inside the pass, once its own values are
   checked, so a value left out falls back to the default (review 4, item 5); never into what the
   editor opens, so the app never writes them into a theme; in the W3C design tokens form, shown
   on the token pages; a test runs each through the main theme's token check.
6. **The database's copy of the names**, the class list included, is written only by
   migrations: a first one inserts today's names, and each release's adds its names and removes
   none (T-181). The reset stops wiping and rewriting it. A test runs the migrations and checks
   the copy holds every name the code has, so a forgotten migration fails the tests. The copy's
   other columns and the class pseudo-classes table, which nothing reads, are dropped.
7. **One short section in `docs/themes.md`**: one table, a row per moment (writing the file,
   install, a platform update, every build): what's checked, what happens if it fails. Then:
   guaranteed, the stylesheet always builds unless the main theme is damaged in the database, the
   stylesheet is over the most that's stored, or Sitefreq itself has a bug, nothing is kept
   unsupported or left out without a warning naming it, and nothing that loads
   from elsewhere is written; not guaranteed, that a theme looks as its author meant after an
   update. The detailed rules stay in the file's schema, shown on hover in a code editor. What
   raises the spec's version, deprecating a name first, and a new meaning taking a new name:
   `changing-the-vocabulary.md`. People
   won't adopt themes whose checks they can't follow (owner, 2026-12-20). For maintainers, a few
   lines in the same doc (its readers include them): what raises the last-change number (a name
   removed, or a css-tree or mdn-data update that takes something away), what the
   record's test shows when css-tree or mdn-data is updated, and what to do; written once the
   test exists, clear and concise (owner, 2026-12-20).

### The code's shape and build order

Settled by review 4 (`~/cfp-stack-parked/t206-review/review-4-plan-2026-12-20.md`, "The real
code's shape", which says what each module owns and what of the trial's code mustn't come back;
its findings are in this ticket). The trial's code isn't kept. In short: the stored rows are read
once into each theme's pieces (today every value is parsed twice); one entry point every caller
builds through runs the staged pass (step 4), which writes each piece once and gives the
stylesheet, the token list and the warnings; one schema, with one walk over a value shared by the
file's check and the build, holding the safety check; the builder's refusal is its own error
kind, caught only around one piece; the stops are their own error kind; anything else is a bug.

Built in this order, each step with its tests, the site working after each (owner, 2026-12-20:
the order is proven by building it):

1. One entry point every build goes through, with no change in behaviour: Root and Dark build
   byte for byte as before. Done.
2. The list refuses a child before its parent (step 3). Done.
3. Versions and the record (step 1). Done.
4. `engines` in, `format` out (step 2), with its migration. Done.
5. The schema's two steps and the safety check (step 4). Done.
6. The pass, with the table of each kind's outcome, tested with broken rows (step 4). Done.
7. Warnings and stops stored and shown (step 4). Done.
8. Token defaults (step 5). Done.
9. The database's copy written only by migrations (step 6). Done.
10. The doc (step 7). Done.

Then one review of the whole change: well organised, nothing repeated, one pass where one will
do (owner, 2026-12-20). Done: review 5.
