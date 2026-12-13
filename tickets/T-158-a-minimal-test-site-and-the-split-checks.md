---
id: T-158
name: 'A minimal test site, and checks that the site and platform are apart'
epic: 'Split: site from platform'
type: chore
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-152, T-153, T-154, T-155, T-157, T-166]
---

The stage's contract cases, checked in the app with its own test database and today's settings
(the Maps key included, until it becomes Somefreq's, T-166). Somefreq covers the first two;
the rest need a second, minimal site in the workspace, used only by the checks:

| Case                    | Checked                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Somefreq's menu, brand  | Narrow screens, Demo shown when signed in, account actions, theme controls, the editor's room                      |
| Somefreq's routes       | Every address still works; a site route clashing with a core name or path fails clearly (T-154)                    |
| Empty settings          | Default navbar, neutral title, core routes; the empty home page; an admin can create Home; sign-in works           |
| A custom navbar         | Uses the public session helpers (T-155); no second menu; protected addresses visited directly still refused        |
| A site's page component | Slash menu, class/style/id kept, its name shown, saved JSON and HTML reopen in the editor and on the page (T-152)  |
| Repeated component      | A repeated UUID or alias, or an alias without a hyphen, fails clearly; empty settings keep every default component |

These cover the split inside this repo, not a new site installed from packages or a real sign-in
(later stages).

The platform's layout checks use Somefreq's favicons (`/favicon.png`, `/faviconAlt.png`,
`/favicon.ico`) as pictures, and run against Somefreq's build; checks run against the test site
need pictures of their own.
