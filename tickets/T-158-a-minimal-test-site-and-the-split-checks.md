---
id: T-158
name: 'A minimal test site, and checks that the site and platform are apart'
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-12
completed: 2026-12-14
related: [T-152, T-153, T-154, T-155, T-157, T-161, T-166, T-173, T-175]
---

The stage's contract cases, checked in the browser. The platform's checks run against a test site
of the platform's own (`test-site/`, owner-approved name: a site used only by the checks, with a
database of its own, never deployed and never a demo), so they don't depend on Somefreq, which
leaves this repo in stage 4 (T-161). Somefreq, the owner's own site, gets checks of its own for
what it adds. The test site chooses its settings when a page first loads, by the address
(`?settings=empty`), as the cases need settings that can't all hold at once.

| Case                    | Where     | Checked                                                                                                                  |
| ----------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------ |
| Somefreq's menu, brand  | Somefreq  | Its links and groups, Map only when signed in, the phone menu, the moth logo, the dark switches and the pink key         |
| Somefreq's routes       | Somefreq  | Every address it adds still works                                                                                        |
| A site route clashing   | test site | A route clashing with a core name or path stops startup, with its message (T-154)                                        |
| Empty settings          | test site | Default navbar, "My site", core routes; the empty home page; an admin's "Create a page named Home" leads to a save       |
| A custom navbar         | test site | Uses the public session helpers (T-155); no second menu; protected addresses visited directly still refused              |
| A site's page component | test site | Slash menu, class/style/id kept, its name shown, saved JSON and HTML reopen in the editor and on the page (T-152)        |
| Repeated component      | test site | A repeated UUID or tag, or a tag without a hyphen, stops startup with its message; empty settings keep every default one |

Sign-in and saves are faked as in the platform's other checks, so the test database never
changes. These cover the split inside this repo, not a new site installed from packages or a real
sign-in (later stages). A setting that stops startup leaves a blank page with the message in the
console, as today; checked as it is.

## Progress

1. Done: the test site (its Worker on 8789, its database seeded at its start, its
   normal settings: a nav with a link, a group and the dark switch, an About page), the platform's
   checks moved onto it, Somefreq's own checks (`somefreq/e2e`). The platform's test page used
   Somefreq's favicon as its pictures; it and the checks now use the platform's placeholders.
   Off Somefreq's dev server, its live reload no longer made Safari wait for the theme's
   stylesheet, and the WebKit checks found the fade from no theme that live has (T-173).
2. The test site's settings are picked by the address (`test-site/src/settings.ts`). Done: empty
   settings (`client/e2e/siteSettings.spec.ts`); the home page's link to a page named Home is
   documented as it is, not changed (the owner's call). A site route clashing,
   by path and by name: the browser checks only that startup stops with the message, as the unit
   tests check each rule. A repeated component the same way (a repeated ID or tag, a tag
   without a hyphen, and an ID that isn't a UUID, a rule since this ticket was written); that
   empty settings keep every platform component needs no check of its own, as the normal
   settings give none either and the layout checks open the test page holding all of them.
   A custom navbar: a nav of the test site's own (`OwnNav`) drawing `accountLinks`, documented in
   `docs/sites.md`, "Its settings". A site's page component (`TestNote`, tag `test-note`): offered
   in the slash menu, named in the breadcrumbs, its setting, class, style and id kept through a
   save, reopened in the editor and on the page, and written back as the same HTML. Documenting
   everything a site imports is T-175.
