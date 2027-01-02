---
id: T-361
name: "A new site's design set up by its first deploy"
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2027-01-02
completed:
related: [T-181, T-349, T-352]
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
