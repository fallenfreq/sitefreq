---
id: T-157
name: "Somefreq's code in its own package"
epic: 'Split: site from platform'
type: chore
state: unstarted
priority:
created: 2026-12-12
completed:
related: [T-151, T-153, T-154, T-155, T-156]
---

The plan's check for this stage is that platform code never imports Somefreq's. Somefreq's code
moves out of `client/` into its own workspace package, which depends on the platform and starts
it through the shared startup (T-153), so the line is enforced as the design system's is (T-151):
the platform doesn't declare the site, so pnpm refuses the import, and the lint rule refuses a
relative path into it. When Somefreq gets its own repo later, the folder moves as it is.

What moves: the entry and `index.html` (title, favicon), its settings, its navbar (T-155), the
moth brand, its footer (T-156), the Contact page, the old portfolio redirects and the demo routes
with the map (T-154), the favicons, and the secret pink shortcut (Ctrl+Shift+K, now in
`main.ts`), added after the shared setup and before mounting. The site imports only the
platform's public exports, never `@/` paths into it.

The build still writes to `api/client_dist` for now; making the site own its build output is the
release stage's work. The package's name goes to the owner first.

Done when Somefreq builds and runs from its package, looks and behaves as now, and an import of
it from platform code fails the checks.

Lint settings: the platform could offer a lint config that a site installs and builds on (the
usual way to share one). Today's root `eslint.config.js` mixes the code rules a site would want
(strict TypeScript, Vue) with this repo's own checks (the docs' Markdown, glossary links, data
files), so deciding what a site gets comes first. Once the shared part is a package, the client's
config imports it by name, and the exception that lets an `eslint.config.js` import the root's by
a relative path (added in T-151) goes.
