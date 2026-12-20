---
id: T-206
name: Themes state the platform version they were made on, and an update keeps what still works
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

Agreed with the owner, 2026-12-20, after two plan reviews
(`~/cfp-stack-parked/t206-review/`). Keeping a theme working on a new platform is its author's
job; the platform never rewrites a saved theme and never freezes a site over one. Browsers solved
the same problem for CSS: what a stylesheet holds that the browser doesn't understand is dropped,
a declaration or a whole rule, and the rest applies. Review 2 showed that leaving whole themes out
froze nearly every customised site on every break (an edited Root is the site's own copy, T-204),
and each fix for that added a rule; this design replaced it.

- **A theme states the platform version it was made on**, as `engines: { "sitefreq": ">=1.4.0" }`
  (npm's field and form; only that form, 1.0.0 or later, on every theme), written at publish
  (T-204). Android apps state the version they were built for the same way (`targetSdkVersion`).
  The theme file's `format` field goes: the stated version says which platform made it.
- **The platform states the last version that changed what themes can use**: raised when a name a
  theme can use (a class, a token, a property, an element, a spec part, a decoration) is removed
  or renamed, or a meaning changes. It only drives warnings and offers, never blocks, so a missed
  raise costs a warning, not a site. The platform's own version is ordinary semver; this number
  rising is a major of the platform and of the spec.
- **After an update, the admin is told and offered a fix.** For each theme that's on and was made
  before that number: a warning, and, when a newer installed release of the same theme exists, an
  offer to switch to it (a publish). The platform's own themes' new releases come with the update
  (T-204), so Root always has one. A site updated by a command is told before it updates, with
  the choice to stop (T-162); a site deployed from a push, as Somefreq is, can't be stopped, so
  it's told on the first admin visit. After a rollback, a theme newer than the platform gets its
  own advice: update the platform again, or switch to the theme's older release.
- **Every build keeps what still works, as CSS does.** Whatever the running release refuses is
  dropped at the smallest level that holds it: a setting or a part (with what reads it); else its
  rule; else a theme that isn't the main theme. Each drop is named in a warning. A rule naming a
  removed class is dropped whole, never the class alone, which would widen it (`.sf-card.sf-old`
  becoming every card). The main theme, which styles the whole site, is never dropped whole. This
  holds for every build (a rebuild, a publish, a preview, a command), as all read the design one
  way.
- **The one stop:** a main theme damaged in the database (its rows don't make a theme at all).
  Then nothing is rebuilt, visitors keep the stored stylesheet, and admins are told.
- **A token the spec adds comes with a default value**, chosen with common sense, used where the
  main theme doesn't set it, so its classes exist and the editor offers them. A main theme need
  only set the tokens without a default (T-180's check). Agreed (2026-12-19) over naming an
  existing token to start from: a value works for a token with no counterpart too.
- **A theme can be opened and fixed whatever the release thinks of it.** Opening reads it the same
  tolerant way and lists what was left out; publishing writes it as read, so what was left out
  stays out once the admin has seen the list. A draft's change that no longer applies is skipped
  and listed (T-204).
- **Installing a theme made on a newer platform is refused**, checked before anything else, with
  a message: "This theme needs Sitefreq 1.9 or later. Update the platform, then install it." It
  may name things this platform doesn't know, which the database can't store, so installing it
  off to switch on later would work for some themes and not others. VS Code refuses an extension
  that needs a newer editor the same way (owner, 2026-12-20).
- **Installing a theme made before the last change to what themes can use** shows what won't
  work, the list a build would give, and installs it without those parts once the admin confirms:
  warn and keep what works, as for themes already installed (owner, 2026-12-20; T-180).
- **The database's copy of the spec's names keeps a name while any theme uses it**: an update
  adds names, and removes in one guarded delete only those no theme uses. Nothing
  reads the copy but the database's own checks; the editor and the build use the code's names.
- **Any change to the names a theme can use is a release**: the record of the last release (Plan,
  step 1) must equal the code's names both ways, so a theme published between releases never
  states a version that lacks names it uses.
- Must be done before sites can install their own themes (T-180).

### Accepted limits

- After an update, a theme made before a change may lose settings, each named, until its author
  ships a release; an admin can switch to another theme or turn a child off.
- A new token's default may not suit an older theme's look (a light default in a dark theme)
  until the theme sets it. The platform's own CSS and components read tokens too.
- A changed meaning raises the version only if the release says so; no check can see a meaning.
  Missing it costs a warning, as the build still keeps what works.
- A site on an older platform can't install a theme made on a newer one until it updates, as with
  VS Code, Ghost and Android.

## Plan

Waits on unbuilt work, as a line in that ticket: publish writes `engines`, the platform's themes'
releases, offering a newer release, opening a theme to fix it, a draft's skipped changes (T-204);
install's refusal and its list to confirm, and the main theme's token check (T-180); told before a
command update (T-162); the update step's names and new releases on a push-deployed site, before the
first admin visit (T-181).

1. **Versions and the record.** The platform has one version, shared by its packages (as Vue's
   and Angular's are) and read from one place by the server and the browser's builder, from
   1.0.0. The spec's version is a number the design system exports. A committed record of the
   last release holds both, the last version that changed what themes can use, the names a theme
   can use and which tokens have defaults. A release command raises the versions and rewrites it.
   The tests, run with the others, fail when the code's names differ from the record (any change
   is a release); when a name has gone and the last-change number, the spec's major and the
   platform's major haven't all risen; and when a token added since has no default or one loses
   it.
2. **`engines` in the theme format** (T-179), `format` dropped, stored in a new required column
   on `themes` (a migration, applied on live with the owner's go-ahead). Root and Dark are edited
   in the repo, so the command that works out their version writes it (T-204); until then it's
   set by hand.
3. **The design is read one way for every build**, with each theme's stated version. The version
   warnings are worked out on each admin visit from the stated versions, a short read, never
   stored.
4. **The builder keeps what works, at three levels**: a setting or a part (the precise message, as
   each is read back; a dropped part takes what reads it), a rule (anything thrown while writing one
   rule drops it), a non-main theme (anything thrown while writing it drops it). An emptied rule is
   dropped, not refused. Build warnings are stored with the stylesheet and shown on every admin
   visit until the design changes, as only a build finds them.
5. **Token defaults** go into the build's input after the read-back, never into what the editor
   opens, so the app never writes them into a theme; in the W3C design tokens form, shown on the
   token pages; a test runs each through the main theme's token check.
6. **The database's copy of the names**: the update step's add and its one guarded delete (T-181);
   the copy's other columns, which nothing reads, are dropped.
7. **One short section in `docs/themes.md`**: one table, a row per moment (writing the file,
   install, a platform update, every build): what's checked, what happens if it fails. Then:
   guaranteed, the stylesheet always builds, keeping what works, unless the main theme is damaged
   in the database, and nothing is dropped without a warning naming it; not guaranteed, that a
   theme looks as its author meant after an update. The detailed rules stay in the file's schema,
   shown on hover in a code editor. What raises the spec's version: `changing-the-vocabulary.md`.
   People won't adopt themes whose checks they can't follow (owner, 2026-12-20).

Before code: a fresh plan review by a separate agent.
