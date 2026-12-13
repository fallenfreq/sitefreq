---
id: T-157
name: "Somefreq's code in its own package"
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-12
completed: 2026-12-13
related: [T-151, T-153, T-154, T-155, T-156, T-166]
---

The plan's check for this stage is that platform code never imports Somefreq's. Somefreq's code
moves out of `client/` into its own workspace package, `somefreq` in `somefreq/` (owner's
choice), which depends on the platform and starts it through the shared startup (T-153), so the
line is enforced as the design system's is (T-151): the platform doesn't declare the site, so
pnpm refuses the import, and the lint rule refuses a relative path into it. When Somefreq gets
its own repo later, the folder moves as it is.

What moves: the entry and `index.html` (title, favicon), its settings, its navbar (T-155), the
moth brand, its footer (T-156), the Contact page, the old portfolio redirects and the demo routes
(T-154), the favicons, and the secret pink shortcut (Ctrl+Shift+K, now in `main.ts`), added after
the shared setup and before mounting. The site imports only the platform's public exports, never
`@/` paths into it.

The map demo is Somefreq's, so its whole front end moves: its page, its search box, add-marker
switch and location marker, and its map and marker stores. The side panel (`StackableSheet`) is
the platform's and becomes public; it keeps only the way collection pages use it (the page says
when it's open and hears it close), and the shared sheet store, which holds only map markers,
becomes the map's own. The map's server side (its calls, tables and Maps key) stays in the API
until T-166.

The build is the site's, with a build setup the platform provides (its `@/` paths, the icon
font, stylesheet and dark-mode start every page needs), so the site's HTML holds only what's
Somefreq's. It still writes to `api/client_dist` for now; making the site own its build output is
the release stage's work.

Done when Somefreq builds and runs from its package, looks and behaves as now, and an import of
it from platform code fails the checks.

Lint settings: the platform could offer a lint config that a site installs and builds on (the
usual way to share one). Today's root `eslint.config.js` mixes the code rules a site would want
(strict TypeScript, Vue) with this repo's own checks (the docs' Markdown, glossary links, data
files), so deciding what a site gets comes first. Once the shared part is a package, the client's
config imports it by name, and the exception that lets an `eslint.config.js` import the root's by
a relative path (added in T-151) goes.
