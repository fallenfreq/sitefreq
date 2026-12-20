---
id: T-206
name: Themes state the platform version they need, and a platform update leaves out those it can't run
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-162, T-177, T-179, T-180, T-181, T-201, T-204]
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

Agreed with the owner (2026-12-19). Keeping a theme working on a new platform is its author's job;
the platform doesn't rewrite saved themes. VS Code works this way: an extension says which editor
versions it supports, and after an update one that doesn't fit is turned off with a message until
its author ships a fixed version. Chrome did the same when it retired its old extension format.

- **The design spec has a version of its own**, by semantic versioning, and each platform release
  says which it implements. Adding to the spec (a class, a token) is a minor version and breaks no
  theme. Removing or renaming a class or a token, or tightening a rule the spec states, is a major
  version. It's a number the design system states, not its package's version, which follows the
  package's code (owner, 2026-12-20; review 1, item 2).
- **A theme states the lowest platform version it needs**, the one it was made on, written at
  publish (T-204), as Ghost's themes state `engines.ghost` and Android apps their lowest system
  version. Ghost dropped its separate theme API version (`engines.ghost-api`) in version 5.
  The file's `format` field goes: the stated version tells which platform made the file, and a
  layout change that breaks themes is a known break, so it raises the oldest version the platform
  runs. npm's, VS Code's and Ghost's files carry no layout number either (owner, 2026-12-20;
  review 1, item 9).
- **The platform states the oldest platform version whose themes it still runs**, raised only by a
  known break: a spec major, or a change to the theme file's layout or the names it can use. A value
  rule that tightens is no known break; the build catches it (below). The platform's own version is
  ordinary semver over everything, so a major that breaks only site code or components leaves themes
  alone (owner, 2026-12-20; review 1, item 2). Components get the same pair when the store comes.
- **A platform update leaves out the themes it can't run.** The rebuild builds without them, and
  admins get a warning naming each theme and what to do: get an updated version from its author,
  or turn it off.
- **The main theme can't be left out**, as it styles the whole site. If the platform can't run it,
  the stylesheet isn't rebuilt: visitors keep the stored one, so the site keeps working, and
  admins see the warning until it's updated or replaced (T-201 stores the stylesheet, which is what
  makes this possible).
- **A site updated by a command on its owner's machine is told before it updates** (T-162), with
  the choice to stop. A site deployed from a push, as Somefreq is, hears on the first admin visit
  after it.
- **A token the spec adds (a minor version) comes with a default value**, chosen with common sense
  when it's added, and the stylesheet uses it where the main theme doesn't set the token. Its
  classes are made and the editor offers them, as for any token. Older main themes lack it, as
  a main theme need only set the tokens without a default. The value matters little: nothing made
  for the older theme uses the token. Agreed with the owner (2026-12-19) over each new token
  naming an existing token it starts as (VS Code's way for its colours): a value works for a
  token with no counterpart too, so every addition stays minor.
- **T-180's check that a main theme sets every token** asks for every token without a default:
  the same result as the tokens of the version it was made on, as every token added since has
  one, with no history kept (review 1, item 8).
- **A theme that needs a newer platform is refused at install** (T-180), with a message saying
  so.
- **The platform's new releases of its themes ship with it**, installed off as any release (T-204),
  so after a spec major the release that's on may be one the platform can't run: the warning names
  the new release as the fix.
- **Nothing a theme holds stops the stylesheet updating.** A setting the running release refuses
  is left out, with a warning naming the theme and the setting, and the rest builds. That's the
  guarantee, whatever the cause; no check can prove a release reads every older theme, as the
  value rules alone come from CSS libraries. The version's job is smaller: a theme older than a
  known break is left out whole, not half-built (owner, 2026-12-20; review 1, item 3).
- **While the main theme can't run, only a save that replaces it is taken** (a release of it the
  platform runs, or another theme); any other design save says why it can't be saved yet, as
  every save rebuilds the stylesheet. Turning on a theme the platform can't run is refused, with
  a message saying it needs an update from its author (owner, 2026-12-20; review 1, item 12).
- **An update only adds to the database's copy of the spec's names** (classes, tokens and the
  rest), and removes a name only once no installed theme uses it: the database refuses to delete
  a name in use, and the app never deletes a theme by itself. A name left behind does nothing, as
  the copy only lets the database refuse an unknown name; the editor and the rebuild go by the
  running code's names (owner, 2026-12-20; review 1, item 11; T-181's update step follows it).
- **A theme the platform can't run can still be opened and fixed.** Opening it reads it the same
  tolerant way: what the release refuses is left out and listed, the admin fixes it and
  publishes, and the new version states the running platform's version. Otherwise a site's own
  theme, whose only author is its admin, couldn't be fixed (owner, 2026-12-20; review 1, item 4).
- Must be done before sites can install their own themes (T-180).

### Accepted limits

- A theme states the version it was made on, not the lowest it could run on: after a rollback, a
  theme published on the newer release is left out, and an older site can't install a theme made
  on a newer one until it updates, as with VS Code, Ghost and Android. The rolled-back release
  still has its own themes, which it runs, for an admin to switch to; visitors keep the stored
  stylesheet meanwhile (owner, 2026-12-20; review 1, item 6).

## Plan

Agreed with the owner, 2026-12-20. What waits on unbuilt work gets a line in that ticket instead:
written by the app at publish, the platform's releases of its themes, and opening a theme the
platform can't run to fix it (T-204); refused at install, and the main theme's token check
(T-180); told before a command updates a site (T-162).

1. **The spec's version is a number the design system exports**, starting at 1.0.0 (not 0.x, as
   T-204). A committed record of the last release holds the platform's version, the spec version
   it implements, the oldest version whose themes it runs, and the names a theme can use
   (classes, tokens, properties, elements, spec parts, decorations). The tests, run on every
   change, fail when a name has gone and the oldest version hasn't risen. They claim no more:
   other breaks are caught by the build (above). What raises the spec's version is spec
   (`docs/design-system/changing-the-vocabulary.md`); the platform's numbers and when the oldest
   one rises are the app's (`docs/themes.md`, beside step 7's table), each in a few lines.
   The platform has one version: its packages share it and move together, as Vue's and
   Angular's do, and the server and the browser's builder read it from one place. It starts at
   1.0.0. A release command raises it and rewrites the record; other pushes leave both alone
   (review 1, item 10).
2. **A theme states the lowest platform version it needs as `engines: { "sitefreq": ">=1.4.0" }`**,
   npm's field and form for it (owner, 2026-12-20). A change to the signed-off format (T-179). Only
   that form, `>=X.Y.Z` with X at least 1, and every theme has it: `*` or none would never be left
   out whole (review 1, item 5). Stored in a new required column on `themes` (a migration, applied
   on live with the owner's go-ahead). Root and Dark are edited in the repo, never published in the
   app (T-204), so the command that works out their version writes it; until then it's set by hand,
   and a test fails when the platform can't run them (review 1, item 14).
3. **The server decides which themes it can run before it sends the design to rebuild**, from
   each theme's stated version, read in the same batch that asks whether a rebuild is due. Themes
   it can't run, and their children, which read their parts, are left out of what it sends. When
   it can't run the main theme it sends no design: it answers with the theme and what to do,
   visitors keep the stored stylesheet, and the admin's page says so. Otherwise every admin page
   would be sent the whole design (83 ms of CPU on live, T-201's "Measure on live first") for as
   long as the theme stayed unfixed (review 1, item 1).
4. **A setting is left out at one place: as it's read back.** Every check a release can change
   is made per setting there, the builder's own value checks included (a colour token's form, two
   values for one property), so none stops the whole build. A main theme's refused token falls
   back to its default, else its classes go missing, which the warning says (owner, 2026-12-20;
   review 1, item 13).
5. **Two kinds of warning.** Version warnings (a theme left out, a main theme the platform can't
   run) are worked out on each admin visit from the stated versions, never stored. Build warnings (a
   setting the running release refuses, left out), only a build can find: they're stored with the
   stylesheet and shown on every admin visit until the design changes, as the rebuild runs once and
   counts as up to date after (review 1, item 1).
6. **A token's spec entry may carry a default value**, in the W3C design tokens form, and the token
   pages show it: it's spec, as another platform building it needs it. It counts as if the main
   theme set the token, at one place, so the stylesheet and the editor's options both get it. The
   record (step 1) notes which tokens have one; a test fails when a token added since has none, or
   one loses it without the oldest version rising, so a default can't be dropped later. No token has
   one yet, so the tests use a theme with a token taken out (review 1, item 7).
   Parked (owner, 2026-12-20): every token defaulting to Root's value when unset, which is
   nearly so already; not now.
7. **One short section in `docs/themes.md`: what's checked, and what's guaranteed.** One table,
   a row per moment (writing the file, install or publish, a platform update, every rebuild):
   what's checked and what happens if it fails. Then one line each: guaranteed, no theme breaks
   or jams the site's stylesheet and nothing is left out without a warning naming it; not
   guaranteed, that a theme looks as its author meant after an update. The detailed rules stay in
   the file's schema, which a code editor shows on hover, never repeated in the doc. People won't
   adopt themes whose checks they can't follow (owner, 2026-12-20).

Before code: a fresh plan review by a separate agent.
