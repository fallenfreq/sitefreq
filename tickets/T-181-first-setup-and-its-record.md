---
id: T-181
name: 'First setup, and its record'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-15
completed: 2026-12-24
related: [T-137, T-159, T-160, T-162, T-163, T-177, T-180, T-201, T-204, T-206, T-224, T-232, T-361]
---

## Who it's for and the problem

A new site gets its design from the reset seed, which wipes themes and vocabulary each time, and
the stylesheet warns "run the seed" when the seed's version changes. Nothing records that a site
was set up, so nothing stops a reset of a live site's design.

## What it should do

From T-206: the release's migration adds its names to the database's copy and removes none, as a
theme made on an older platform keeps what it can still write, a property since removed included.
Only migrations write the copy, the class list included; the reset leaves it alone. The tests
fail when a release forgets its migration; `pnpm sitefreq:release` could write that migration
itself, from the names the release record adds.
The first admin visit after a deploy installs the platform's new theme releases: it checks whether
this release's Root and Dark are installed, installs only those, off, then rebuilds (T-201). So
every site gets them the same way, however it was updated (a command, the admin screens, where the
admin is already there, or a push), and first setup uses the same step. Not a migration: each runs
once per site, in order, so a new site would install every past release. Flyway's repeatable
migrations rerun when they change, for data like this; Cloudflare's have none (owner, 2026-12-20).

The plan's "Safe initialisation and database migration" (T-159):

- First setup: import the platform's themes (T-180), then in one transaction the starter list
  (Root on, Dark on for the dark switch, the rest off), the collapse widths, the stylesheet built
  from them (T-201: the server never builds it) and a record that setup is done. A plain insert of the record guards it. With the record there, setup never runs
  again; later runs only import new themes, off.
- An empty database is new. One with content and no record stops with a message: never a reset.
- The class vocabulary is the platform's data, kept apart from themes; a release's vocabulary
  changes reach a site by its migration (T-206; it is the design system's,
  `@sitefreq/design-system`).
- The version warning goes. The reset stays as a tool for the platform's own development and
  checks, never a step of setup or updating.
- For now it runs by a command and in the test site; how a site owner starts it is T-163.

## Plan (draft 3, 2026-12-24)

Built the same day, on T-180 Part 3's code. Draft 1 also held switching a site to a newer Root. Its
review found that needs a preview, a way back and an answer for a site's own themes, so it's a
ticket of its own (T-232), and this one is first setup alone. What differs from "What it should do"
is in "The owner's answers".

### Where things stand

- **A new site can't set itself up.** With only its migrations applied, a database holds the names and
  the design record, and no theme or width (run, 2026-12-24). The stylesheet's address answers 500.
  The first admin visit is told the rebuild is due, builds with no theme on, throws ("No theme is
  on") and stores that as a bug in Sitefreq, asking the admin to report it.
- **Only the reset seed sets a design up**, and it deletes every theme first.
- **The install already runs in an admin's browser** (T-180), and an admin's page already asks on
  each visit whether the design needs work (`rebuildStylesheetIfDue`).
- **It's cheap there** (measured 2026-12-24): the builder an admin downloads to rebuild is 242 KB
  compressed; with the install 246 KB, with Root's and Dark's files too 263 KB. Checking Root takes
  about 60 ms on the laptop. Storing it is one save (T-180's "The measurement").
- "The version warning goes" and "only migrations write the names" are done already (T-206).

### How others do it

WordPress and EmDash (Cloudflare's own CMS, on Workers and D1) set a new site up when it's first
opened, not by a command. WordPress calls a site installed when an essential setting is there
(`is_blog_installed` reads `siteurl`), not by a mark kept for it, and stops, rather than install over
them, when it finds tables but not that setting.

### What happens

The server's answer to "does the design need work?" (`readDesignForRebuild`) gains one state, **new**: no
theme is on (owner, 2026-12-24). It's asked first, before the stamp and before a stored stop, as either
would hide it. The app never lets the last theme be turned off or deleted, so a site that's set up
stays so.

For a new site the admin's page:

1. Installs this release's Root, then Dark, through T-180's check and save. One already installed is
   left, so a setup that stopped halfway carries on.
2. Sends one design save turning them on (`startDesign`): Root, then Dark, held to the checks
   `setEnabledThemes` makes, and the default widths if the site has none. Not the missing ones alone: the
   widths must share a unit, and a site's own may be in another.
3. Asks again, and is told the stylesheet is due, as after any change: the rebuild there already builds
   and stores it. (Draft 3 had this in step 2's save; as a step of its own it needs nothing new.)

It says "Setting up the site's design…", then shows it. A failure says why, and the next visit tries
again. A second tab's save is refused by the design record's trigger, and it says nothing.

- **Who may do it** is any admin, whose role comes from Zitadel, so a stranger who opens the site
  first gets nothing.

`sitefreq-seed` stays the reset, for development, the test site, the checks, and Somefreq's releases
until T-232. `docs/hosting.md`'s steps for a new site lose `pnpm seed:live`: signing in as an admin
does it.

### Checks

API tests, through the calls an admin's page makes, as no browser check can sign in:

- A database with only its migrations is set up, its stylesheet byte for byte a seeded one's; asked
  again, there's nothing to do.
- Stopped after Root, after Dark, and before the last answer comes back: the next visit finishes, with
  nothing twice. Two tabs at once: one sets up, the other finds it done.
- Pages, tags and a changed width there before are there after, and the stylesheet uses that width.
- "New" is found though a stop is stored, as every new site has one today.
- A visitor or a signed-in non-admin sets nothing up; a page from an older release leaves it.

In the browser, with the calls stood in for as the rebuild's are: the page shows the new stylesheet and
says what it's doing, a failure says so, and a visitor's page never downloads the
install or the themes' files.

### Steps

1. The new answer, and the save that turns the themes on.
2. The admin's page: the package's export of the install, the themes' files, the setup.
3. The docs.

### The owner's answers (2026-12-24)

1. Setup runs on the first admin visit, not by a command: it reuses the install as it is, it's how
   WordPress and EmDash do it, and a site owner who doesn't write code needs no terminal for this part
   of T-163.
2. No setup record, and no other mark: "no theme is on" is enough.

3. Newer releases of Root and Dark come with the page to manage themes (T-232), so nothing is installed
   after a deploy until then: installed off with nothing to switch it on, each new Root would write about
   16,500 of the free plan's 100,000 daily rows for nobody. Until then Somefreq uses `pnpm seed:live`, as
   now.

### Accepted limits

- A second admin tab opened in the same seconds shows no styles until its next page load, as after an
  update (T-201's "Accepted limits").
- Until an admin first signs in, a new site has no stylesheet, so pages put there by a command (as
  Somefreq's home page is) show unstyled. Since T-361, only when its deploy couldn't set it up.
- A migration of ours, or a change made to the database by hand, can empty the list, as T-224's
  migration does. The next admin visit then sets the site up again with Root and Dark (owner,
  2026-12-24). Ours, only until the first release other sites install (T-160): from then a platform
  migration keeps the list (docs/database.md, "Migrations"; owner, 2026-12-26).

### Review of draft 1

A separate agent (2026-12-24), its claims run on databases in memory. Taken: "a theme is on" alone isn't
safe, as a migration can empty the list, and setup would then have failed on every visit (the owner
kept the check and accepted the rest, above); the widths there before; the answers' order; the losing tab; what no browser check can do. The switch's faults went to
T-232 with it.

### Review of the code

A separate agent (2026-12-24) ran the page's real code against the real router, losing the request and
then the answer at each save, and two tabs at once: the next visit always finished, and nothing was
stored twice. Taken: the themes' files in the published package, messages that weren't true once the
themes were on, and the notice staying until the styles show. Not tried: a real sign-in on a new live
site, as no check here can sign in.
