---
id: T-153
name: "Shared startup taking the site's settings"
epic: 'Split: site from platform'
type: feature
state: done
priority:
created: 2026-12-12
completed: 2026-12-13
related: [T-152, T-154, T-155, T-156, T-157, T-158]
---

## Who it's for and the problem

A site should start the app by handing the platform its settings, not by copying
`client/src/main.ts`. Today that file is the platform's startup and Somefreq's at once.

## What it should do

One platform function takes one typed settings object from the site's entry and returns the Vue
app for the site to mount. Changing a setting means a rebuild, which is fine: no CMS menu builder
and no second place for settings. Importing the platform starts nothing; nothing that depends on
the component list is made before the settings arrive.

The function is `createSiteApp`, after Vue's `createApp`, and the settings are `SiteSettings`
(owner-approved). All are optional. Each arrives with its default, in the ticket named: added
earlier, a setting's stand-in default would be Somefreq's menu, logo or footer kept in the
platform, which those tickets take out, and `routes` without T-154's clash check would let a site
silently replace a core page (Vue Router replaces a route of the same name).

| Setting      | What it is                                              | When left out                            |
| ------------ | ------------------------------------------------------- | ---------------------------------------- |
| `title`      | The browser tab's default title and fallback text brand | "My site" (this ticket)                  |
| `navigation` | The site's navbar, a Vue component                      | `SiteNav` with the account items (T-155) |
| `brand`      | The stand-in header's brand, a Vue component            | Plain shared brand (T-156)               |
| `footer`     | A Vue component                                         | Plain shared footer (T-156)              |
| `routes`     | A flat list of the site's routes and redirects          | None (T-154)                             |
| `components` | Extra page components, in today's `ComponentData` shape | None (this ticket, T-152)                |

The order, from today's `main.ts`: check the settings (component UUIDs and aliases, route names
and paths); make the one component list and the one router, which the editor store and the
navigation share; make the shell with the site's navbar, brand and footer; install Pinia, the
query client, the key shortcuts and scroll restoration (before the router, as now); keep finding
the session without holding up public pages, the error reporting and the theme tokens' loading;
return the app. Somefreq's pink shortcut is its own code, added before it mounts (T-157).

The shell keeps what every site needs: the page area, prompts, toasts, announcements, the
editor's room below the page, and hiding the header and footer in the editor. A site's settings
hold no server secrets. Page titles stay the CMS's; `title` is only the default.

Done when Somefreq runs on it unchanged in look and behaviour. An empty settings object giving
the stand-in header, neutral title, core routes and the empty home page comes with T-154–T-156;
T-158 checks both.
