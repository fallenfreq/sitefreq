---
id: T-201
name: 'The stylesheet built when themes change, not when asked for'
epic: 'Split: safe setup and themes'
type: feature
state: started
priority:
created: 2026-12-18
completed:
related: [T-002, T-007, T-162, T-163, T-177, T-180, T-181, T-190, T-203, T-204, T-206]
---

## Who it's for and the problem

A site owner on Cloudflare's free plan, which allows 10 ms of CPU a request (waiting on D1 doesn't
count). Most site owners bring a free account (T-163). Building the stylesheet took 145 and 173 ms
of CPU on live (2026-12-18, `wrangler tail`; 17–30 ms warm on the laptop). It works only because
Cloudflare lets a Worker go over "infrequently", without saying how often. If it goes over
consistently, visitors get error 1102. Today a build happens on any request that reaches a new
server instance after the edge cache expires.

## What it should do

- The stylesheet is built when what it reads changes (the themes that are on and their order, a
  draft published, the collapse thresholds, a release's vocabulary), then stored. Installing or
  editing a theme that's off changes nothing visitors see. A request sends the stored text, well
  under 10 ms.
- A new release changes the fixed CSS, so the stored stylesheet carries the version of the code
  that built it, and a release rebuilds it.
- The build, and T-180's checks before it, run where the free plan allows them. Not in a queue:
  tested on the free plan (2026-12-18, a throwaway Worker, the same fixed work run as a request
  and as a queued job), both were cut off at about 2 s of CPU (`exceededCpu`), and a third queued
  job in a row was cut at 50 ms. The leniency is a budget that repeated over-runs use up, not a
  higher limit. The owner chose (2026-12-18) the owner's browser checking and building, the server
  keeping only cheap checks, over requiring Workers Paid (30 s).
- Run as a command (the seed, T-180's first form), all of it happens on the owner's machine.

## The plan (2026-12-19, for the owner, then a review)

Rewritten after review 1 (`~/cfp-stack-parked/t201-review/review-1-plan-2026-12-19.md`) and the
owner's point that a theme change is checked by an admin before visitors see it.

### Where the time goes, and why the server can't build

Two halves. A Worker keeps nothing between requests, so today any request that misses its memory
and the minute-long cache builds again: storing the result fixes that, whoever builds it. And a
build still costs 145–173 ms on live at the moment of a change. On the laptop, warm, a whole build
is about 14 ms, of which about 10 ms reads the theme rows back into theme files and checks them,
and about 3 ms writes the CSS. So the server never builds or reads a theme whole, even once per
change: the free plan's leniency runs out after a few over-runs in a row (above).

### One stylesheet per site, stored in D1

A theme's CSS depends on the other themes that are on, so the same theme writes different CSS on
two sites: its place in the list (the first also styles the page; the others stop where its class
starts again), the other themes' classes in its selectors, the first theme unsetting tokens only
the others set, its parent's parts, the classes made from all the themes' tokens together, the
site's vocabulary and collapse widths, and the fixed CSS. So the site stores the whole stylesheet.

It's stored in the site's D1 database, at today's address (`/styles/sf-system`), behind today's
cache. Not a deploy's files (they change only with a deploy), and not R2 or KV: D1 needs nothing
new set up, and only D1 can be written in the same batch as the change, so the two never disagree.

It's stored as plain text in ordered pieces of at most 50 KB, read back in order and joined. D1
refuses a statement over 100 KB, and the commands (`wrangler d1 execute --file`) put each value
in the statement's text, as the seed's own inserts are split for (review 1, item 6); whether a
value bound by the Worker counts isn't documented, so every path writes the same pieces. Not
compressed: gzipped it is 18 KB today (measured 2026-12-19), so one row would fit for now, but it
grows with each theme on and would meet the same limit later, every path would need a compress
step, and Cloudflare already compresses what it sends visitors.

### Drafts, preview and publish

**Waits on T-204 (theme versions).** Review 2 (`~/cfp-stack-parked/t201-review/review-2-plan-2026-12-19.md`,
items 1–3, 6, 7) found a draft as a whole off copy fails: a child names its parent's ID, a copy
writes thousands of rows against the free plan's 100,000 a day, nothing marks a draft. Agreed
(owner, 2026-12-19): a draft holds only what changed, as WordPress's Customizer stores a
changeset; preview applies it in the admin's browser; publish applies it and stores the
stylesheet in one save; a draft's saves are guarded by its own version, a publish by the design
record. How it's stored is T-204's: a draft is unpublished changes to the site's own layer over a
theme version. The table below is the earlier copy design, kept until T-204 replaces it.

As WordPress's Customizer and Shopify's theme editor do: changes are made on a draft, previewed,
then published. A draft reuses what installing already does (T-177): a theme's ID names one exact
version, and a new version arrives off, keeps its class, and is swapped for the old one in the
list. A theme that's on is never edited, so its ID keeps naming one version (review 1, item 7).

| Step                            | What happens                                                                                                                                                | What visitors get                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| A new site                      | The installer or seed, on the owner's machine, stores the stylesheet                                                                                        | The whole look from the first visit  |
| A theme installed               | It arrives off; its rows are stored, no stylesheet (an off theme writes no CSS)                                                                             | No change                            |
| Start editing a theme           | The admin's browser reads the theme as its file, gives it a new ID and installs it off (T-180's import): the draft. Its values are copied as stored (below) | No change                            |
| Edit the draft, any number      | Each save stores what changed in the draft's rows, no stylesheet; a changed value must pass the checks                                                      | No change                            |
| Preview                         | The previewing admin's browser builds the stylesheet with the draft swapped in, for that screen only. Admins only for now (owner, 2026-12-19)               | No change                            |
| Publish                         | The admin's browser builds the stylesheet with the draft swapped in, sent with the new list in one save                                                     | The new look on their next page load |
| Go back                         | The old version is still installed: swapping it back is a publish                                                                                           | The old look on their next page load |
| Turn a theme on or off, reorder | As a publish                                                                                                                                                | The new look on their next page load |
| Collapse widths changed         | Previewed in the browser; Save stores them and the stylesheet together (the vocabulary is the platform's: only an update changes it)                        | The new look on their next page load |
| A platform update or rollback   | The update command, as it deploys. Where none runs (Somefreq deploys from a push), an admin's browser the next time one opens the site signed in            | The previous release's stylesheet    |
| A visit                         | The server sends the stored text                                                                                                                            | One database read, or the cache      |

"Next page load" is today's cache: the stylesheet is kept up to a minute, by the browser
(`max-age=60`) and by Cloudflare's cache. An admin who publishes and reloads still sees the new
look at once (review 1, item 10): the publishing tab fetches the stylesheet again with
`cache: 'reload'`, which refreshes the browser's copy for its other tabs too, and the publish
deletes Cloudflare's cached copy, which reaches only the data centre the admin is using. The
publishing tab already shows the stylesheet it built. Visitors served by other data centres may
see the old one for up to a minute: accepted.

### The checks guard the way in, not the build

A later release may refuse a value an earlier one took (T-180's checks; a css-tree or mdn-data
upgrade). The platform checks its own theme files again before a release, but never sees a site's
own themes. If the build checked every value, such a release would stop every rebuild and publish
on that site, and visitors would keep the old stylesheet for good (review 1, item 5). So:

- New input is checked: an install, and a value an admin changes in a draft.
- What's stored is built as it is. The build still checks that each piece reads back from the
  tables, and leaves out, with a warning, one that doesn't or that it can't write (T-206).
- A stored value a newer release refuses is a warning naming the theme and the value; building and
  publishing carry on. The app never changes it by itself.
- A draft copies its theme's values as stored, so an old theme can be copied to be fixed.

Which of today's checks are the read-back's and which are a value's rules isn't settled: the
builder runs from theme files (below), but still reads each theme back through the whole theme
format, so one value or class a newer release refuses stops the rebuild (review 3, item 2). It
can't happen while a site has only the platform's own themes, which its tests check; T-206 settles
it before sites install their own (T-180): every build keeps what it can still write and warns
about what the release doesn't support, as this section says, and leaves out with a warning only
what it can't write (a piece naming a class, token or spec part the release doesn't have).

### Who may store a stylesheet

Only an admin's browser, or a command on the owner's machine. Never a visitor's browser: the server
can't tell a real build from a made-up one without building it again, and a stored one is sent to
everyone. A preview is built in the viewer's own browser and never stored, so it needs no trust.

It's safe for an admin's browser to send CSS the server can't check: anyone who could skip the
browser's checks needs an admin's sign-in, which already changes pages and adds images from any
website, and CSS runs no scripts. It's the usual way: WordPress's "Additional CSS" and Shopify's
theme editing let a site's admins store raw CSS. A theme from the store is checked by the
platform's own code in the admin's browser, which the theme can't change.

Two things a stylesheet sent by hand can do that page content can't (review 1, item 9): it styles
every screen, the editor and other admins' included, as the app is one page with one stylesheet;
and it can load an image from another website on every page, which the theme format refuses
(another site would see every visitor). Accepted (owner, 2026-12-19): admins are trusted alike,
and a stylesheet sent by hand isn't held to the theme format. No scan for addresses: CSS escapes
hide one from a text search.

### How a design save is guarded

Every design save (an install, a draft's edit, a publish, the collapse widths, a rebuild after an
update) is one batch that
starts by updating one design record: its version and the editor tab that saved last. A trigger
on that record holds the page save's rule (the pages router's `save`): taken if the design is still at the
version the save was made from, or this tab saved last and the save makes a higher version.
Otherwise the trigger refuses, and D1 drops the whole batch, so nothing half-lands. The page asks to
reload.

- Why a trigger: a statement matching nothing doesn't stop a batch; only a constraint or a trigger
  can ("An exception can be in SQLite only called by a table constraint or trigger", Oskar
  Dudycz, event-driven.io). Putting the rule in every statement's `WHERE` (the other way people
  use on D1) would need it on each insert of a draft, and one missed would half-save.
- Proved on a throwaway local D1 (2026-12-19): a stale tab, a late older save and a repeat of the
  same version were refused with their rows not stored; the same tab's next save, sent before it
  heard back, was taken.
- A tab sends one design save at a time (saves send only what changed, so they must land in
  order); changes made meanwhile go in the next. A retry after a lost answer makes a new version.
- The page save keeps its own rule in its one statement: it works, and a design save is many
  statements.
- drizzle-kit doesn't make triggers, so it is written in a migration of its own, its reason in a
  comment there.
- The trigger runs only on a row the save updates, so with no row every save would go through
  unguarded (review 2, item 4). The migration that makes the record also inserts its one row, the
  table allows only that one (`CHECK (id = 1)`), and nothing deletes it: every site has it,
  Somefreq included, with no setup step. Refusing a save whose update matched nothing can't be
  done inside a batch, as the batch has landed when that's known.

### What's stored with the stylesheet

The stamp of the code that built it, made once per build and known to both the page's code and the
server's, so a deploy counts as new code. A stylesheet whose stamp isn't the server's, or none
stored, is rebuilt by the next admin to open the site signed in (the update row above); until then
visitors get the old one, or with none the error the address gives today. The editor works
unstyled meanwhile, as the rebuild runs in code as the page loads. A new site stores one at first
setup (T-181), whose record is written only with it, so a setup that stops halfway runs again.

The enabled themes' token list (each token's name, value and kind, as the stylesheet makes classes
from them), which the editor's pickers offer. Every page asked the server for it, and the server
read every theme whole to answer, about 8 ms warm on the laptop and uncached: over the free plan's
limit on live, as the stylesheet was (review 3, `~/cfp-stack-parked/t201-review/review-3-code-2026-12-19.md`, item 1). It's made from the same themes, so
it's built and stored with the stylesheet, by whoever builds it, and the server sends the stored
copy. Not loaded only by the editor: the demo editor is public. About 7 KB, so one field of the
design record.

### The stamp

SvelteKit's pattern (its `version` setting), for the same problem, a tab or a stored file made by
an older release:

- Each build of the site makes one stamp, the time it was built, as SvelteKit does. It goes in the
  page's HTML, which the same build writes with the code it loads, and in a small file among the
  built files. In the HTML rather than in a script, so a new stamp renames no script and a deploy
  costs no download.
- The server reads that file from its own deploy: Cloudflare keeps each Worker version's files
  with it, and the server's reads of them come from its own version ("Version skew and static
  assets", Cloudflare's docs). Read once per server instance, as it can't change under it. A file
  that can't be read is an error, never "no stamp": a save then fails with a message, rather than
  rebuilding over and over.
- The command stores none (the seed's), so the first admin visit after it rebuilds once.
- Every deploy has an admin rebuild once, even one that didn't change the builder: one way,
  predictable, against tracking which deploys did. Cloudflare's own version ID, which needs no
  build code, isn't there in local dev, so dev and the checks would need a second way.
- Dev and the checks follow an edit to the builder's code: each watch build makes a new stamp, so
  the next admin page load rebuilds.
- The file is public, as SvelteKit's is: it says only when the site was built.

### What the server checks (all cheap)

1. An admin, the check a page's save makes, through the app's calls (`/trpc`), so the
   forged-request checks apply (`docs/auth.md`, "Forged requests"); not a new address of its own.
   Every design save.
2. The design record's trigger (above), and the save's stamp is the server's: a tab running an
   older release is refused and asked to reload.
3. A size limit on the whole stylesheet (today's is 222 KB).
4. The database's own keys hold the changed rows' structure (classes, tokens and properties that
   exist, no duplicates, valid JSON).

The stylesheet is only ever sent as its own CSS file, never put into a page's HTML, with
`X-Content-Type-Options: nosniff`.

### Accepted limits

- Between an update and its rebuild, visitors get the previous release's stylesheet: it works,
  but a new component may lack its styles. A site updated on its owner's machine stores the new
  one as an update step (T-162). Somefreq, deployed by Cloudflare from a push, has no step of its
  own (Cloudflare's build token can't write to D1): visitors get the previous one until an admin
  next opens the site signed in, however long that is (T-203 to look at again). Theme changes
  between deploys don't wait on this: each is built and stored as it's saved.
- A builder bug is fixed by a release and a rebuild; the command always works as the way back.
- After a restore (Time Travel), a tab that saved last could save on top of rows the restore took
  away (review 2, item 5). So a restore's last step clears the design record's "tab that saved
  last": every open tab's next save is then refused and reloads, but one opened at the restored
  version. Restores are rare and by hand, so it's a written step, not code: T-201 adds it to
  `docs/hosting.md`, "D1", when the record exists.
- Old versions and drafts stay installed until an admin deletes them (an off theme can be deleted,
  T-177).
- A page from an older release that asks whether a rebuild is due is sent the whole design (about
  600 KB) before it finds it can't use it (review 3, item 7): only a page that started as a deploy
  landed, as each page load gets the newest release's page.
- A second admin whose rebuild was refused because the first stored it keeps the page's old
  stylesheet until their next page load (review 3, item 7): two admins opening the site within
  the same seconds after a deploy.

### Releasing it on Somefreq

Somefreq is already set up, so it never runs first setup: apply the migration, run the command on
live to store the stylesheet, then push (each with the owner's go-ahead, as any live change).

### Measure on live first

- Sending an admin's browser the design's rows (about 2,800 rows, 570 KB; 0.8 ms to turn into JSON
  on the laptop).
- A publish carrying a 220 KB stylesheet, and serving the stored one from its pieces.
- A 220 KB stylesheet written by the command.
- Starting a draft: an install of a whole theme's rows (T-180's own measurement).

Measured on live (2026-12-19, the core's release, Workers Logs' CPU time, requests that missed the
cache):

| Request                                    | CPU (ms)        | How often                        |
| ------------------------------------------ | --------------- | -------------------------------- |
| The stylesheet, from its pieces            | median 6 (3–14) | a visitor's page, past the cache |
| The token list, stored                     | median 7 (3–17) | every page                       |
| The smallest call (the collapse widths)    | median 4 (2–16) | every page, for comparison       |
| An admin's "is a rebuild due?", up to date | 3               | every admin page                 |
| Sending the design to rebuild from         | 83 (wall 445)   | once per deploy, one admin       |
| Storing the rebuilt stylesheet             | 8               | once per deploy, one admin       |

Before the release the stylesheet took 145–173 ms per build. The highs of the first three are
Cloudflare's own (the smallest call has them too). Sending the design is over the limit, once a
deploy, within the "infrequently" Cloudflare allows: accepted (owner, 2026-12-19), to be made
leaner if deploys become frequent.

### Where it runs is the caller's choice

The browser builds because of the free plan's limit, not because the build belongs there: on Workers
Paid, or if the build gets cheap enough, it may move back to the server (owner, 2026-12-19). So
the parts are kept apart, each knowing nothing of where it runs:

1. **Checking and building**: plain code that takes what it needs in memory (the themes as their
   files, the list, the collapse widths, the code's stamp) and gives back the stylesheet, or what
   the checks found. No database, no browser or Worker calls, so it runs in a browser, a command or
   a Worker alike. Today's builder reads the database itself; that read moves out. The class
   vocabulary it takes from its own code (`@sitefreq/design-system/vocabulary`, its source), not
   the database's copy, so the code's stamp covers it: otherwise a rebuild after a push would use
   the old vocabulary and be stamped current, and nothing would rebuild when the copy is updated
   (review 2, item 8). The copy stays, for the keys theme rows point at, written by the release's
   migration (T-181). A stored rule naming a class the code's vocabulary no longer has is a
   warning, and the rule is left out whole (T-206), as "The checks guard the way in" says.
2. **Reading the design**: the rows, read in one call, and turning them into theme files (plain
   code, as 1).
3. **Storing**: one server write that takes a built stylesheet and the change, through the design
   record, whoever built it.
4. **The callers**, thin: the admin's browser (via an admin call for 2, then 1, then 3) and the
   command (2, 1, 3 on the owner's machine).

Moving it to the server later is a new caller (the server runs 2 and 1 before 3, and the browser
stops sending the stylesheet); 1 to 3 don't change.

The browser's copy of 1 is large: about 1.1 MB, 216 KB as sent compressed (measured 2026-12-19
with today's builder, which still holds the database library; the checks' css-tree and mdn-data
are 192 KB of it). So it's a file of its own, loaded only when an admin previews, publishes or
rebuilds, as the editor's code already is, and a check makes sure a visitor's page never loads it
(review 1, item 11). The browser keeps it after the first time: its name changes only with its
content, and today's built files are sent `max-age=0, must-revalidate`, so a later use asks and is
answered "not modified" without downloading it again.

### Still open

- No route changes the design yet: T-201 adds the stored stylesheet, the design record, the
  command's build and the rebuild after an update; T-177's list, T-180's install and T-007's save
  follow the rules above.
