---
id: T-361
name: "A new site's design set up by its first deploy"
epic: 'Split: setting up a site'
type: feature
state: started
priority:
created: 2027-01-02
completed:
related: [T-181, T-339, T-349, T-352, T-362]
---

A site fresh from the Deploy button has no design until its first admin logs in (T-181): until then
its pages show unstyled, and every visit logs two Errors, the request and `sf-system stylesheet: none
stored` (`api/src/server/stylesheet.ts`, a 500), so the owner's first look at the Logs page is a list
of errors for something that isn't wrong (seen in T-352's run, 2027-01-02).

T-181 put setup on the first admin visit so an owner who doesn't write code needs no terminal for
it. Since T-349 every deploy runs in the host's build, and its last step already builds and stores
the stylesheet (`sitefreq-stylesheet live`), stopping on a new site ("no theme on yet"). So no
terminal is needed there either.

Decided (owner, 2027-01-02): when the deploy finds a new site, it sets the design up as the first
admin's page does (Root and Dark installed and on, the default collapse widths), with the platform's
own install, then builds and stores the stylesheet. The admin's page stays the fallback, as it is for
the stylesheet, for a deploy that can't reach the database. The writes are the same one-time ones as
the admin's setup, at the first deploy in place of the first log in.

To check first: that the install (`@sitefreq/api/platformInstall`) runs in the build as it does in
the browser. Then the docs that say a new site is set up at the first admin visit (docs/themes.md,
"A new site's design"; docs/sites.md; docs/hosting.md, "Setting a site up"; T-181's accepted
limit). The owner's guide (docs/setting-up-a-site.md) already says nothing either way.

### The plan, as built

T-181's owner decision 1 put setup on the first admin visit so that no terminal was needed; since
T-349 the deploy runs in the host's build, so that reason no longer holds there. Its other reasons
stay: the same install code runs, and "no theme on" is still the only mark.

`sitefreq-stylesheet`, finding a new site, sets the design up in its copy of the site's tables with
the platform's own code (the install and the save that turns the themes on, as the admin's calls
make them), then builds the stylesheet as for any design and stores it with the rows the setup added,
as one file: the design save first, so the whole file is refused if the design was saved since it was
read (an admin setting it up at the same moment, or another deploy). Added rows are those above each
table's highest row number in the copy, since the setup only inserts. A build that stops, or a
database out of reach, leaves it to the admin's page, without failing the deploy.

### Found when picked up

- The install already ran in node: the reset seed runs it. A trial on a database with only its
  migrations took about 0.2 s and only added rows (13 tables), besides the design record's update.
- docs/sites.md said a stylesheet build that stops "exits 1"; it has exited 0 and left it to the admin
  since T-339. Corrected with this change.

### Accepted limits

- A visit between the code going up and this step (seconds) still gets no stylesheet, as after any
  update.
- The first deploy writes the same rows the admin's setup wrote (Root alone counts about 16,500 of
  the free plan's 100,000 a day), once.

### Review of the plan

A separate agent (2027-01-02): nothing serious. Taken: the new part only sets up, and the one existing build path builds, from
the version first read; added rows by row number; a new site's own messages; the rows count; the
docs it had missed.

Not taken: catching a setup that throws and leaving it to the admin's page. Nothing reachable throws
there (our own theme files, checked clean by the tests; a site whose list was emptied, with its own
rows and widths, is tested too; the same release's migrations just run), and the command catches no other fault of its own code (owner: only fixes for
what's reachable, 2027-01-02).

### Review of the code

A separate agent (2027-01-02): nothing wrong in what's written. Taken: the setup also reads the design
set up and hands back the version to save from, so the tests cover what the command stores, and no
check that can't fail is left in the command; the test builds from the rows stored too (without it, a
missing light/dark row went unseen); docs/hosting.md's deploy steps; a comment. Those fixes reviewed
again: none.
