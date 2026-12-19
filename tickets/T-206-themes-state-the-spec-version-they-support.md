---
id: T-206
name: Themes state the design spec version they support, and a platform update leaves out those that don't
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-19
completed:
related: [T-162, T-177, T-180, T-181, T-201, T-204]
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

- **The design spec has a version**, by semantic versioning, and each platform release says which
  it implements. Adding to the spec (a class, a token) is a minor version and breaks no theme.
  Removing or renaming a class, or tightening what a value may be, is a major version.
- **Each theme says which spec versions it supports**: a key of its own beside its version,
  written by the app at publish (T-204). The file's `format` field stays the file format's
  version.
- **A platform update leaves out the themes that don't support its spec.** The rebuild builds
  without them, and admins get a warning naming each theme and what to do: get an updated version
  from its author, or turn it off.
- **The main theme can't be left out**, as it styles the whole site. If it doesn't support the new
  spec, the stylesheet isn't rebuilt: visitors keep the stored one, so the site keeps working, and
  admins see the warning until it's updated or replaced (T-201 stores the stylesheet, which is what
  makes this possible).
- **A site updated by a command on its owner's machine is told before it updates** (T-162), with
  the choice to stop. A site deployed from a push, as Somefreq is, hears on the first admin visit
  after it.
- **A token the spec adds (a minor version) has no value in older main themes**, which must give
  every token one (T-204): what the stylesheet does for it until the theme is updated is to
  settle here.
- **A theme made for a newer spec than the platform's is refused at install** (T-180), with a
  message saying so.
- **The platform's new releases of its themes ship with it**, installed off as any release (T-204),
  so the release that's on may not support the new spec: the warning names the new release as
  the fix.
- **Within a supported version, the rebuild's checks split in two:** that a theme reads back whole
  from the tables stays strict (a fault in what they hold); a value the running release refuses is
  a warning naming the theme and the value, the rule is left out, and the build carries on
  (T-201's "The checks guard the way in, not the build"). That's the last resort, for what the
  version doesn't catch.
- Must be done before sites can install their own themes (T-180).
