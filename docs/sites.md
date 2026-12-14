# Building a site

A site built on Sitefreq is its own package: its start, its settings and its own pages and
components, built together with the platform's. Somefreq (`somefreq/`) is one.

## A site's package

It depends on the platform's client, `@sitefreq/client`, and imports only what that package's
public entry exports (`client/src/index.ts`): the startup, the settings, the nav, footer and other
parts a site draws, the types its settings take, toasts and prompts, signing in and the API's
client. The platform's own files reach each other by `#/` paths (`imports` in its
`package.json`), which only its own files can use: a site's `#/` path is its own, and never
reaches into the platform.

The platform never imports a site. A site's ESLint settings build on `@sitefreq/eslint-config`,
which refuses a relative path into another package and an import of a package the site doesn't
list.

## Its build

A site's Vite config takes the platform's build setup as its plugins:

```ts
// vite.config.ts
import { sitefreq } from '@sitefreq/client/build'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: sitefreq() })
```

The setup builds the platform's code with the site's and adds what every page needs to the site's
`index.html`: the dark mode from the first paint when the system asks for it, the fonts, the icon
font's preload and the theme's stylesheet. The site's `index.html` holds only what's its own: its
title, its favicon, the `#app` box and its start. The platform's public files (the editor demo's
pictures) are served beside the site's, at the same addresses, so a site doesn't use those names
for its own.

The build goes to the site's `dist/`. The site's `build` passes `--emptyOutDir`; its watch build
doesn't, as tabs still open load the old files.

## Its server

A site is one Cloudflare Worker: the platform's server and the site's built pages. Its server
entry makes the platform's server with the site's server settings (its own calls: "Its calls"),
and depends on the platform's API package, `@sitefreq/api`:

```ts
// server/index.ts
import { createSiteServer } from '@sitefreq/api/server'

export default createSiteServer({ calls: somefreqCalls })
```

Its `wrangler.toml` names that file as `main`, `dist/` as its static files (`[assets]`, bound as
`ASSETS`, with no SPA setting), and its database, bound as `DB`. Cloudflare serves a file that's
there without asking the server; any other address reaches the server, which answers the
platform's own and gives the app's page for the rest. Its dev server is `wrangler dev`, which
reloads when the site or the platform's server is rebuilt. Somefreq's is `somefreq/wrangler.toml`
(`docs/hosting.md`, "The Worker").

The seed is the platform's command, `sitefreq-seed local|live`, run from the site's folder.

## Its calls

A site's own calls are a tRPC router made with the platform's `router` and procedures
(`publicProcedure`, `secureProcedure`, `adminProcedure`, `accountProcedure`, from
`@sitefreq/api/server`), given to the server as its `calls` setting. The server joins them to the
platform's at `/trpc`. All of a site's calls sit under one name, the site's own, so a platform
update can never add one of the same name; a name both use stops the server as it starts, and a
site's test that starts its server finds it first. Calls made any other way (a tRPC setup of the
site's own) are joined too, but without what the platform's builders add: errors worded for the
person, the sign-in checks, and a sign-in that can't be checked just now asking them to try
again.

```ts
// server/calls.ts
export const somefreqCalls = router({ somefreq: router({ mapMarker: markersRouter }) })

// server/index.ts
export default createSiteServer({ calls: somefreqCalls })
```

A call reads the site's own settings and secrets from its context's `env`, and checks them
itself, so one that's missing stops only what needs it, which says so. Somefreq's map is the
example: without its Google Maps key the map says it isn't set up, and the rest of the site works.
The platform's helpers for queries (`writeTogether`, `newestId`, `mustExist`, `nameRule`, the
errors a call can throw) come from the same entry.

In the browser, a site makes its calls and the platform's with one helper, typed from its list.
Its app's type check includes `server/` for that type.

```ts
// src/trpc.ts
import { createSiteTrpcClient } from '@sitefreq/client'
import type { somefreqCalls } from '../server/calls.ts'

export const trpc = createSiteTrpcClient<typeof somefreqCalls>()
```

## Its tables

A site's own tables are Drizzle tables in its `server/schemas/`, and their migrations, made by
drizzle-kit from them (the site's `pnpm migrate`), are in its `migrations/`. The platform ships its
own, which a site never copies or changes.

- **Names carry the site's.** Each table and index name starts with the site's
  (`somefreq_map_markers`), so a platform update can never clash with it.
- **No link into a platform table.** A site's table stores a platform row's id as a plain value,
  never a foreign key, and its code copes with a row that's gone: a platform migration that
  rebuilds a table would delete every row that cascades from it (`docs/database.md`,
  "Migrations"). The platform exports none of its tables; a site reads the platform's data
  through its calls.
- **Each owner's migrations change only its own tables.**

`sitefreq-migrations` gathers both owners' migrations into the site's `gathered/`, which its
`wrangler.toml` applies: the platform's at the top, the site's under its package's name
(`gathered/somefreq/…`). The site's `migrate:push:local` and `migrate:push` run it first. A
site's tests make an in-memory database from the same list (`siteMigrations` from
`@sitefreq/api/migrations`, `createMemoryD1` from `@sitefreq/api/d1Memory`).

## Its settings

A site starts the platform with its settings and mounts the app it returns:

```ts
// src/main.ts
import { createSiteApp } from '@sitefreq/client'

createSiteApp({ title: 'My site', routes: [], components: [] }).mount('#app')
```

| Setting      | What it is                                | Without it                         |
| ------------ | ----------------------------------------- | ---------------------------------- |
| `title`      | The browser tab's title, and the site's   | "My site"                          |
| `components` | Its page components, after the platform's | The platform's only                |
| `routes`     | Its pages and redirects                   | The platform's only                |
| `navigation` | Its nav, in the header                    | The platform's nav, with the brand |
| `brand`      | The brand in the platform's nav           | The title, linking home            |
| `footer`     | Its footer                                | The plain footer, with the title   |

Any component reads them with `useSiteSettings()`, the title filled in when the site gave none:
a site's footer names the site by `title` rather than writing it again. They come from the site's
code, so they're fixed once the app starts: a change needs a rebuild. They're not reactive, and a
component can't change them.

**A nav of the site's own.** A `navigation` built on `SiteNav` gets the account button with it. A
nav the site writes itself gets none from the platform: it draws `accountLinks`, the links for
whoever is signed in ("Log in"; or Account, Admin for an admin, and Sign out), its own way. The
links only decide what shows: the platform still sends a visitor to sign in, and anyone without
the page's role to No access, at a protected address visited directly, whatever the nav shows.

## What startup refuses

The settings are checked before anything runs, and a mistake stops startup with a message naming
it, rather than a page that silently does the wrong thing.

- **A route under a platform page's first part.** The platform owns every address under its
  routes' first parts (`/admin`, `/c`, `/docs`…) and `/` itself, so a site's route can't cover a
  platform page, now or when the platform adds pages under them; Vue Router would let it,
  silently. First parts are compared without capitals. A site's route starts with a fixed word,
  not a placeholder (`/:slug` would take every address), and has no empty parts (`//`).
- **Two routes at the same address,** as Vue Router reads them (`/blog/:slug` and `/blog/:id`), or
  with the same name as each other or as a platform route.
- **A component ID that isn't a strict UUID:** lowercase, its version and variant in their places,
  as `crypto.randomUUID()` makes one. The ID is the component's name in saved pages, so it can
  never be one of the editor's own block names (`image`, `paragraph`) and take its place, nor
  another component's. The type says so too.
- **A component tag without a hyphen** (`site-card`, not `card`), as HTML's own custom tags must
  have: no tag of HTML's has one, so a component is never read back as a built-in block.
- **A component ID or tag used twice,** the site's or the platform's: a repeat is an error, never
  a replacement.

## Its code

- **A template imports every component it uses.** One that isn't imported shows nothing, and only
  a warning in the browser's console says so; the type check fails instead
  (`checkUnknownComponents` in its `vueCompilerOptions`), and so does lint
  (`vue/no-undef-components`). The platform's own files do the same.
- **Lint is strict by default:** no casts, no `any`, no `!`. A site turns off what it chooses in
  its own `eslint.config.js`, after the shared settings.
