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

For now the build goes to `api/client_dist`, which the API's Pages project serves; the site's
`build` passes `--emptyOutDir`, its watch build doesn't, as tabs still open load the old files.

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
