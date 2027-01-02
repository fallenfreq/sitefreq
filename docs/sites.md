# Building a site

A site built on Sitefreq is its own package: its start, its settings and its own pages and
components, built together with the platform's. test-site (`test-site/`), the template a new site's
starter is made from (`starter/README.md`), is one; Somefreq, in a repo of its own, is another.

## A site's package

It depends on the platform's client, `@sitefreq/client`, and imports only what that package's public
entry exports (`client/src/index.ts`), each listed in [site-reference.md](site-reference.md) with
its props and fields, and `startSite` from its start-up entry, `@sitefreq/client/start`
("Its settings"). Importing the public entry starts nothing. The platform's own files reach each
other by `#/` paths (`imports` in its `package.json`), which only its own files can use: a site's
`#/` path is its own, and never reaches into the platform.

The platform never imports a site. A site's ESLint settings build on `@sitefreq/eslint-config`,
which refuses a relative path into another package and an import of a package the site doesn't
list, and its type settings on `@sitefreq/tsconfig`, the strict ones the platform is checked with
(`"extends": ["@vue/tsconfig/tsconfig.dom.json", "@sitefreq/tsconfig"]` for its pages).

The platform's packages run on Node 24 or later (their `engines`), the version they're checked
with. That's for the build setup and the platform's commands (`sitefreq-migrations`,
`sitefreq-seed`, `sitefreq-check-themes`, `sitefreq-stylesheet`, `sitefreq-deploy`), which run the installed
platform's built code; the seed, the theme check and the stylesheet build in a database in memory,
with Node's own SQLite.

The libraries a site shares with the platform, the site declares itself: `vue`, `vue-router`,
`pinia` and `@tanstack/vue-query` for its pages, `drizzle-orm` and `zod` for its server, and
`vite`, `typescript` and `eslint` among its development dependencies. Each is one copy for
both, or the site and the platform would have two routers, two stores or two database layers.
The platform's tools that need TypeScript or ESLint use the site's own, which its checks run;
a copy of the platform's would be one they never use. The platform's packages name each as a
peer, with the versions they work with.

Cloudflare's tools are the site's own too: `wrangler`, which runs its Worker and its database
(the platform's commands call it and read the site's config with it, as its build setup does, so
the api and the client name it as a peer), and
`@cloudflare/workers-types` in its server's tsconfig `types`, which give the database and
binding names the platform's server types use. Everything else comes with the platform's
packages, at the versions it was checked with, and they need no install settings.

## Its build

A site's Vite config takes the platform's build setup as its plugins:

```ts
// vite.config.ts
import { sitefreq } from '@sitefreq/client/build'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: sitefreq() })
```

The setup builds the platform's code with the site's and adds what every page needs to the site's
`index.html`: its light or dark theme from the first paint (the one last chosen, else as the device
asks), the text fonts and the theme's stylesheet, what the page does if the app's code doesn't load
("Its page"), and on each of its scripts the nonce the server swaps for each answer's own ("Its
server"). The site's `index.html` holds only what's its own: its
favicon, the `#app` box with what it shows until the app starts ("Its page"), and its start. Not its
title: the server writes each page's, in place of any it has ("Its server"). The platform's public
files (the editor demo's pictures) are served beside the site's, at the same addresses, so a site
doesn't use those names for its own.

The build goes to the site's `dist/`. The site's `build` passes `--emptyOutDir`; its watch build
doesn't, as tabs still open load the old files.

## Its page

Until the app's code has arrived, which on a slow phone takes seconds, only the site's `index.html`
can show anything. What's in its `#app` box shows until the app starts, and mounting the app
replaces it, as Vue does with any app. The app is mounted once its first page is ready, that page's
own code included, so a site says "Loading…" there, as the app does, in an element with the id
`app-loading`. Shown only once the page has been loading 200 ms, so a fast load never flashes it:

```html
<!-- index.html -->
<head>
	…
	<style>
		/* The page's "Loading…" (in #app) is hidden for its first 200 ms. */
		@keyframes hidden-at-first {
			from {
				visibility: hidden;
			}
		}
	</style>
</head>
<body>
	<div id="app">
		<div
			class="sl-cover"
			style="--sl-cover-min: 20rem; animation: 0s 200ms both hidden-at-first"
		>
			<div class="sl-stack sf-gap-sm">
				<p id="app-loading" class="sf-loudness-1">Loading…</p>
			</div>
		</div>
	</div>
	<script type="module" src="/src/main.ts"></script>
</body>
```

If the app's code doesn't load, the platform's script in the page (from the build, "Its build")
puts its own words in `#app-loading`, and finishes any animation in `#app` that ends, so they show
at once:

- **A file that's missing reloads the page.** Just after a deploy, the new version reaches
  Cloudflare's servers one by one, and a browser can get a page from one and ask another for files
  it hasn't yet, or has dropped: for 26 to 84 s in the deploys measured (T-325). Nothing can be
  unsaved before the app starts, so a reload loses nothing. It waits 1 s, doubling, at most 15 s
  apart. From the second reload on the page says "This page is being updated. Trying again…".
- **After 2 minutes of reloads,** or offline, or if the app's code stops with an error before the
  app starts, the page says "This page couldn't load. Refresh to try again.", in the app's words.

Counted: a module script at the site's address (the app's code) that fails to load, code the app
asks for that doesn't load, and an error thrown in a file at the site's address. Not a script of
any other kind failing to load (Cloudflare's own, which an ad blocker may refuse), another
site's, or a script written in the page. Accepted limit: an error thrown as the first page's own
code runs is told apart from that code not loading by no browser, so it reloads too, for 2 minutes,
before the words. Accepted limit until Safari has WebKit's fix: there, a page's own code that
failed to load stays failed in that tab, reloads included, so it says it couldn't load after the 2
minutes; a new tab loads it (WebKit bug 270357). A site with no `app-loading` element gets none of
this:
its page shows what it has until the app starts. Once the app has started, a page whose code
doesn't load says so with a Refresh button, and never reloads by itself (client/README.md, "New
versions").

Its classes come from the theme's stylesheet, which the build puts in the page's head, ahead of
the box, so it looks as the app's own does. A site may show something else there, or nothing. A
page drawn ahead of time comes with its drawing in the box instead ("Its server"), which the app
takes over as it starts.

## Its server

A site is one Cloudflare Worker: the platform's server and the site's built pages. Its server
entry makes the platform's server with the site's server settings (its own calls: "Its calls"),
and depends on the platform's API package, `@sitefreq/api`:

```ts
// server/index.ts
import { createSiteServer } from '@sitefreq/api/server'
import { testSiteCalls } from './calls.ts'

export default createSiteServer({ calls: testSiteCalls })
```

Its `wrangler.toml` names that file as `main`, `dist/` as its static files (`[assets]`, bound as
`ASSETS`, with no SPA setting, and `run_worker_first = ["/"]`), its database, bound as `DB`, and where
it keeps the pictures people add and the pages drawn ahead of time, KV namespaces bound as
`PICTURES` and `DRAWINGS`, what counts browsers' problem reports, a rate limiter bound as
`PROBLEM_REPORTS`, and the queue its failed deployments come by (`[[queues.consumers]]`)
(docs/hosting.md, "Pictures", "Drawings", "Problem reports", "Failed deployments").
Cloudflare serves a file that's there without asking the server; any other address, and `/`,
reaches the server, which answers the platform's own and gives the app's page for the rest
(`/index.html` is sent to `/` by Cloudflare).

Every page is the site's page with its title (`Page name · Site title`, the site's title alone at
home) and a Content Security Policy: scripts run by the answer's nonce only, and what they start.
A script of the site's own that needs more lists it in `policySources`, by directive, for every
page or for pages loaded signed in only (a policy is fixed as its page loads, and signing in always
loads a page). Somefreq's map is one:

```ts
createSiteServer({
	policySources: { forSignedIn: { 'script-src': ["'unsafe-eval'", 'blob:'] } },
})
```

The site's published pages and collections are drawn ahead of time in an admin's browser, as a
signed-out visitor sees them. A visitor who isn't signed in, or a search engine, asking for `/`, a
page or a collection gets its drawing while it's current, with its head (title, canonical address,
Open Graph tags) and the data it was drawn from, and the app takes it over as it starts; an address
naming nothing published answers 404, unless it's a page's old address (below). Signed in, the app
as before, and an old address moves on as for a visitor. `/sitemap.xml` and
`/robots.txt` are made from what's published, unless the site has its own file of either name.

A published page is at `/<its slug>`, which may have several parts, each a slug (`/about/team`, with
no page needed at `/about`). The server matches an address with the app's own routes, the platform's and the site's,
which the site's build writes among its files, so it ranks it as the app does: a site's route wins
over a page at the same address, and a page can't be given an address a route has (the pages list
says so of one whose address a route added since takes). The platform has every address under its
routes' first parts (`/admin/team`); a site's route has only the addresses it matches. A site's own
files are served before the server is asked, so a file or folder in the site's public files at a
page's address, with no dot in its name (a page's slug can't hold one), takes that address from the
page. When a published page's slug changes, its old address moves for good (301) to the page while it's
published, the
request's query kept, until a page is given that slug in the slug prompt (a slug made from a new
page's name skips it); a page renamed twice is reached from both, and a deleted page's go with it.
Any other address that no
route or published page has answers 404, `/favicon.ico` among them: a site names its icon in its page's head
(`<link rel="icon">`), or a browser asks for that one.

The site's dev server is `wrangler dev`, which reloads when the site or the platform's server is
rebuilt. test-site's is its `dev` script (`README.md`, "Developing").

For hot reload as well, run `vite` beside it: its own address serves the pages, and passes the
stylesheet, the calls and signing in to the Worker, on the port the site's Wrangler config gives it:

```toml
# wrangler.toml
[dev]
port = 8790
```

Set it there, not with `wrangler dev --port`, which Vite can't see; a server Vite never reaches,
such as test-site's checks' server, may name its port on its command. Give each site its own: with none
set, Wrangler uses 8787, or any free port when another site's Worker has that one, and Vite would
then show the other site's.

A new site's design is set up by its first deploy (docs/themes.md, "A new site's design"), and
its themes are managed on the themes page, a newer Root or Dark among them (docs/themes.md, "Managing a
site's themes"). The seed, `sitefreq-seed local|live`, run from the site's folder, puts the design back to
its start: it deletes every theme the site has. It's for developing.

`sitefreq-stylesheet local|live`, run from the site's folder after its build, stores the site's
stylesheet for that build, as the first admin to open the site after an update otherwise does; the
deploy runs it (docs/hosting.md, "The Worker"). It reads the build's stamp from the files Wrangler's `[assets] directory`
names, builds the stylesheet from the database's design and stores it, asking nothing. On a site with
no theme on yet, it first sets the design up (docs/themes.md, "A new site's design") and stores it with
the stylesheet, as one save. It does nothing if the stored one is that build's already. A design saved
while it works wins: it stores nothing, and the next admin to open the site rebuilds it, or sets it up,
if need be. A build that stops, or a database it can't reach, stores nothing and leaves it to that
admin too, without failing the deploy; warnings are stored, as an admin's page stores them.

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
export const testSiteCalls = router({
	testSite: router({
		notes: router({
			list: publicProcedure.query(({ ctx: { db } }) => db.select().from(notes)),
		}),
	}),
})

// server/index.ts
export default createSiteServer({ calls: testSiteCalls })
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
import type { testSiteCalls } from '../server/calls.ts'

export const trpc = createSiteTrpcClient<typeof testSiteCalls>()
```

## Its tables

A site's own tables are Drizzle tables in its `server/schemas/`, and their migrations, made by
drizzle-kit from them (the site's `pnpm migrate`), are in its `migrations/`. The platform ships its
own, which a site never copies or changes.

- **Names carry the site's.** Each table and index name starts with the site's
  (`test_site_notes`), so a platform update can never clash with it.
- **No link into a platform table.** A site's table stores a platform row's id as a plain value,
  never a foreign key, and its code copes with a row that's gone: a platform migration that
  rebuilds a table would delete every row that cascades from it (`docs/database.md`,
  "Migrations"). The platform exports none of its tables; a site reads the platform's data
  through its calls.
- **Each owner's migrations change only its own tables.**

`sitefreq-migrations` gathers both owners' migrations into the site's `gathered/`, which its
`wrangler.toml` applies: the platform's at the top, the site's under its package's name
(`gathered/test-site/…`). The site's commands that apply migrations run it first (test-site's
`dev` and `start`). A
site's tests make an in-memory database from the same list (`siteMigrations` from
`@sitefreq/api/migrations`, `createMemoryD1` from `@sitefreq/api/d1Memory`). Its type is its own,
not Workers' `D1Database`, so a test in TypeScript that hands it to drizzle loads Node's types,
not Workers'.

## Its saved data

What a site keeps in one place and shows in many, changed without code: its title, its main menu, its logo,
and any entries an admin adds. Each is on the admin's Data page, saved as JSON in the database, and is plain
data: what an entry's values mean is up to what shows them. The title is text; the menu is a list the nav takes
as its links (a title, and an address or the links it opens; an icon if it likes); the logo is an uploaded
picture's address (`/uploads/…`), or `null`, which the platform's nav shows as its link home in place of the
title. A picture whose address is in any entry's value is in use: the Pictures page names the entry, and won't
delete it.

**An entry an admin adds** has a name, a type and a value. Its type is a
[JSON Schema](https://json-schema.org) (draft 7), which its value is checked by as it's written and as it's
saved; it names no component, and no component names data. A new entry is text, `{ "type": "string" }`. A
company's details, as its type and its value:

```json
{
	"type": "object",
	"properties": { "phone": { "type": "string" }, "email": { "type": "string" } },
	"required": ["phone", "email"]
}
```

```json
{ "phone": "01234 567890", "email": "hello@example.com" }
```

- **A page writes it `{{company.phone}}`,** in a sentence or a link's address (docs/editor.md, "Saved data in
  a page"), or in a component's setting, which can take a whole list or group ("Its page components").
- **Its name** takes small letters, numbers and `_`, and stays as it's made. The platform's entries each have a
  capital in theirs (`mainMenu`), so one an update brings never meets it.
- **A change that would take away a value a page uses is refused,** and so is deleting its entry; the
  message names the pages. One that a component's setting on a page can't take is only warned of, as it's written:
  two components may want different things of one list. A value named inside a setting's text, or in a list written
  by hand there, isn't checked until the page is next drawn or edited.
- **Anyone can read every entry,** as they're all sent with every page: at most 100,000 bytes together.
- **A misspelt word in a type is passed over,** as JSON Schema says: `"requierd"` asks for nothing.

[`useSiteData()`](site-reference.md#usesitedata) gives the platform's entries to any component of the site's, and
follows changes, so a nav of the site's own shows the same menu its own way ("Its page frames"):

```vue
<script setup lang="ts">
import { SiteNav, useSiteData } from '@sitefreq/client'
import SiteLogo from './SiteLogo.vue'

const siteData = useSiteData()
</script>

<template>
	<SiteNav :items="siteData.mainMenu">
		<template #brand><SiteLogo /></template>
	</SiteNav>
</template>
```

The server puts them in every page, so the first thing drawn has them; a tab already open shows a change
once it's reloaded. Until an admin saves one, the title is "My site", the menu is empty and there's no logo. A save of the
platform's is checked against what its code takes, so a release that takes less brings a migration of what's
saved.

## Its page frames

What's round a page, such as its nav and footer, is its page frame. A frame is a page like any other,
made in the editor, whose content holds the `frame-page` block: each page shown in the frame goes there,
beside a sidebar as well as between a nav and a footer. Adding the block to a page makes it a frame at its next save,
and taking it out makes it a page again.

- **Admin > Page frames** lists them, with the pages using each. A new one starts as a copy of
  the default.
- **A page is shown in the frame chosen in its editor's "⋮" menu**, or else in the default, which an admin
  picks with Use as default in the list. Collections and the site's code pages are in the default.
- **Every site starts with one**, Main frame, the default: the platform's nav, given the main menu, and footer. It's a page of
  the site's own, to change as any other.
- **The admin pages are always in the platform's own**, its nav and footer in code, so a mistake in a frame can't take away the way
  back to them. A frame that can't be shown gives way to it too, and an admin is told.
- **A frame that pages use, or the default, can't be deleted or lose its `frame-page`**; the message names
  the pages. Nor can a frame hold two, be shown in another, or be over 100,000 bytes, as it's sent with every
  page in it.

Any page takes `site-nav` and `site-footer` from the `/` list as it does any block. A nav or footer of the
site's own is one of its page components ("Its page components"), with `content: ''` where nothing is written in
it, as in a nav:

```ts
// src/site.ts
export const site: SiteSettings = {
	components: [
		{
			uuid: '1c4e7a92-3b5d-4f60-8a71-5d2e9c0b6f38',
			alias: 'my-nav',
			component: MyNav,
			content: '',
		},
	],
}
```

`site-nav` shows the main menu, or one given it, so a page can have a second, with a name of its own for screen
readers, which is Main unless it's given one: `<site-nav menu="{{footer_menu}}" label="Footer">`.

A nav built on [`SiteNav`](site-reference.md#sitenav) gets the account button with it. A nav the site
writes itself gets none from the platform: it draws [`accountLinks`](site-reference.md#accountlinks)
its own way.

A component in a frame draws from the site's code, its themes, its saved data and its own settings, never
from anything else in the database: pages drawn ahead of time ("Its server") are drawn again when those or
the frame change, and wouldn't be for anything else.

## Its page components

A component of the site's becomes a block page builders can add to a page by being in its settings' `components`
("Its settings"), with an ID, a tag and what it holds. **What it can be given on a page is its props,** said once, by
their TypeScript types:

```vue
<!-- src/components/TeamList.vue, <team-list> on a page -->
<script setup lang="ts">
defineProps<{ team: { name: string; role: string; photo?: string }[]; columns?: 2 | 3 | 4 }>()
</script>
```

A page builder sets each in the Attributes panel or the code view, by hand or from the site's saved data, and the
component never knows which (docs/editor.md, "A component's settings"):

```html
<team-list columns="3" team='[{ "name": "Al", "role": "Baker" }]'></team-list>
<team-list team="{{team}}"></team-list>
```

- **A setting is plain data:** text, numbers, true or false, fixed choices, `null`, and lists and groups of them. A
  prop that takes anything else (a function, a component, `any`, a list of a fixed length) is no setting. The site
  doesn't start with a component that needs one, and says which.
- **A component is never given a value its type refuses.** It has its own default instead (Vue's `false`, for true or
  false); one with none, for a setting it requires, isn't drawn, nor what's in it, and the editor says why. So it needs no checks of its own.
- **A property the type doesn't name is accepted,** as TypeScript accepts one, so one list can go to components that
  each show some of it. `name?: never` refuses one.
- **A property's comment can ask more of it,** with `@pattern` (a regular expression), `@minLength`, for a
  list `@minItems`, and for a number `@exclusiveMinimum` (what it has to be more than). The comment's words
  say what a pattern takes, where a value doesn't fit it.
- **A change of its type reaches pages as they're drawn again,** after the site's next deploy: an admin is told
  of each setting that no longer fits, with its pages. A prop renamed or taken away loses what pages gave it, at
  each page's next save.

The build reads the types with the TypeScript settings of the site's `tsconfig.app.json`, from a component's `.vue`
file, which it has to be.

## Its settings

A site's settings are a plain object in `src/site.ts`, with nothing started. Its title and menu aren't
among them ("Its saved data"). Its start hands them to the platform with `startSite`, from the start-up
entry, `@sitefreq/client/start`, which shows the app in the page's `#app` once its first page is ready:

```ts
// src/site.ts
import type { SiteSettings } from '@sitefreq/client'

export const site: SiteSettings = { routes: [], components: [] }

// src/main.ts
import { startSite } from '@sitefreq/client/start'
import { site } from './site'

startSite(site)
```

Each setting, and what the site gets without it, is under
[`SiteSettings`](site-reference.md#sitesettings) in the reference.

An admin's browser draws the site's published pages ahead of time with the same settings: the
platform's build reads `site` from `src/site.ts` itself, so the file and its export keep those
names. The build also runs it in Node, to write the app's routes for the server ("Its server"): it
builds it for Node with the site's own Vite config, then imports it. So it and what it imports run
with no browser: no `window`, `document`, `self` or `location` until a component is used. A
library it imports that imports a stylesheet fails there, as Node can't import one: the site lists
it in its Vite config's `ssr.noExternal`, so it's built in, as the platform's own client is.

## Its keybindings

A site adds a keybinding for the whole app with [`addKeybinding`](site-reference.md#addkeybinding),
before it starts, so a mistake stops the start:

```ts
// src/main.ts
addKeybinding('Ctrl+Shift+K', openSearch)

startSite(site)
```

- **It needs Ctrl or Cmd,** as it acts everywhere, text boxes and dialogs included: on a key alone, that
  key couldn't be typed, or Escape close a dialog.
- **Ctrl and Cmd are different keys.** A site that wants its keybinding on a Mac's Cmd and on Ctrl
  elsewhere adds both.
- **The site's wins** over the platform's on the same keys, such as Save's, and over the browser's. A
  few keys the browser keeps for itself, such as Ctrl+T.
- **Taking over one of the platform's is told** while the site is being developed, in a message on
  the page that names it: change the keys, remove the keybinding, or say that it's meant. Visitors
  never see the message. The platform's names are under
  [`PlatformKeybinding`](site-reference.md#platformkeybinding).

    ```ts
    addKeybinding('Ctrl+S', printPage, { replacesPlatformKeybinding: 'Save' })
    ```

    It names what it replaces, so if an update puts another of the platform's on those keys, that's
    told too. One that no longer replaces anything does nothing.

## What startup refuses

The settings are checked before anything runs, and a mistake stops startup with a message naming
it, rather than a page that silently does the wrong thing.

- **A route under a platform page's first part.** The platform owns every address under its
  routes' first parts (`/admin`, `/c`, `/docs`…) and `/` itself, so a site's route can't cover a
  platform page, now or when the platform adds pages under them; Vue Router would let it,
  silently. First parts are compared without capitals. A site's route starts with a fixed word,
  not a placeholder (`/:slug` would take every address), and has no empty parts (`//`).
- **A route under a first part the server answers itself,** before the app is asked (`/trpc`,
  `/auth` and others): the message names it.
- **Two routes at the same address,** as Vue Router reads them (`/blog/:slug` and `/blog/:id`), or
  with the same name as each other or as a platform route.
- **A component ID that isn't a strict UUID:** lowercase, its version and variant in their places,
  as `crypto.randomUUID()` makes one. The ID is the component's name in saved pages, so it can
  never be one of the editor's own block names (`image`, `paragraph`) and take its place, nor
  another component's. The type only catches an ID with fewer than four hyphens; startup checks
  the rest.
- **A component tag without a hyphen** (`site-card`, not `card`), as HTML's own custom tags must
  have: no tag of HTML's has one, so a component is never read back as a built-in block.
- **A component ID or tag used twice,** the site's or the platform's: a repeat is an error, never
  a replacement.
- **A keybinding used twice,** its modifiers in any order; one without Ctrl or Cmd; one with Shift and a symbol, as which
  keys make a symbol differs by keyboard; or one with a
  modifier that isn't Cmd, Ctrl, Shift or Alt ("Its keybindings", above). These are checked as each
  is added.

## Its code

- **A template imports every component it uses.** One that isn't imported shows nothing, and only
  a warning in the browser's console says so; the type check fails instead
  (`checkUnknownComponents` in its `vueCompilerOptions`), and so does lint
  (`vue/no-undef-components`). The platform's own files do the same.
- **Its store names carry the site's.** Pinia stores share one set of names, and Pinia quietly
  hands two stores of the same name one state, so a site's start with its name
  (`somefreqMap`) and a platform update can never clash with them.
- **Lint is strict by default:** no casts, no `any`, no `!`. A site turns off what it chooses in
  its own `eslint.config.js`, after the shared settings.

## Updating Sitefreq

Updating from the admin screens is planned (T-162); until then a site is updated in its code.
Renovate does step 1 on the branch the staging copy is built from ("A staging copy"), and a site
that chooses has a real release go live by itself ("Going live by itself"). By hand, from the
site's folder:

1. Set every `@sitefreq/…` package in `package.json` to the new version, exactly (no range), and
   run `pnpm install`. A version under a day old installs too: pnpm adds it to
   `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` itself (the older version's lines can go).
   A pre-release (`0.4.0-rc.1`) is tried on the staging copy, never put on live.
2. Run the site's checks.
3. Push it to `main`. The deploy applies the new version's migrations, puts up the code and stores
   the stylesheet built for it (docs/hosting.md, "The Worker"; docs/database.md, "Applying a
   migration on live").
4. A newer Root or Dark is offered on the themes page (docs/themes.md, "Managing a site's themes"),
   taken by an admin there.

When a release raises the last change for themes, the site's own themes state it in their
`engines` first (docs/themes.md, "For maintainers"): until then the site's checks fail, so the
update waits for that change, made on Renovate's branch.

## A staging copy

A site tries each new Sitefreq version on a copy of itself, with its own data, before it goes on
the live site. Renovate keeps one branch, `renovate/sitefreq`, at the site's newest `main` plus the
highest Sitefreq version published, pre-release or real, and the host builds that branch at a fixed
address of its own (Cloudflare: `docs/hosting.md`, "Staging"). Nobody runs anything: a new version
is tried by opening the address.

- **Setting it up:** Renovate's app on the site's repo, and a `renovate.json` that extends
  Sitefreq's preset, `github>fallenfreq/sitefreq//renovate/site` (`renovate/site.json`, followed on
  Sitefreq's `main`). The preset sets only Sitefreq's packages; whatever else Renovate updates is
  the site's choice. A site that sets its own `branchPrefix` gets another branch name, which
  the platform's staging deploy doesn't build (`sitefreq-deploy staging`, which knows Renovate's
  branch), so such a site keeps a staging line of its own. `renovate.json`
  goes on `main` before the app is installed, or the app opens a pull request with its own
  suggested settings instead. pnpm (11 and later) holds back a release under a day old, its
  `minimumReleaseAge`; by hand `pnpm install` exempts each one itself, but Renovate's lockfile
  doesn't, so the site exempts Sitefreq's packages in `pnpm-workspace.yaml`,
  `minimumReleaseAgeExclude: ['@sitefreq/*']`, or the branch fails the frozen install its checks
  and the host's build run.
- **Going live:** once the branch holds a real release, it goes live as "Updating Sitefreq" says
  from step 2, pushed to `main` as any change is. The site's checks have a job of their own, "Ready
  for live", that fails while any `@sitefreq/…` package is a pre-release, and the site's `main`
  requires it. In its GitHub workflow, beside the other checks:

    ```yaml
    ready-for-live:
        name: Ready for live
        runs-on: ubuntu-latest
        steps:
            - uses: actions/checkout@v7
            - run: |
                  node -e '
                  const p = require("./package.json")
                  const pre = Object.entries({ ...p.dependencies, ...p.devDependencies })
                      .filter(([name, version]) => name.startsWith("@sitefreq/") && version.includes("-"))
                  if (pre.length) {
                      console.error("A pre-release is for staging: " + pre.map((e) => e.join("@")).join(", "))
                      process.exit(1)
                  }'
    ```

- **Going live by itself:** the site's `renovate.json` extends Sitefreq's
  `github>fallenfreq/sitefreq//renovate/go-live` preset in place of the staging one, which it takes
  in itself (`renovate/go-live.json`), and its
  GitHub repo allows auto-merge (Settings, General, "Allow auto-merge"). Its "Ready for live"
  check, on Renovate's branch, also waits for the host's staging build of the same commit (on
  Cloudflare, "Workers Builds: <Worker's name>"; Somefreq's `.github/workflows/checks.yml` does it
  with `lewagon/wait-on-check-action`), so a release's migrations have applied on staging before it
  can go live. Not a check `main` requires itself: the host skips building a text-only change, which
  could then never merge, and only Renovate's update merges itself. Renovate's pull request then
  merges itself, by GitHub's auto-merge, once the checks `main` requires pass,
  and the deploy takes it live. A pre-release never does, as "Ready for live" fails for one; a later real
  release on the same branch does. A deploy that stops (a migration that fails) shows on the admin's
  Logs page, as does a staging build that fails (docs/hosting.md, "Failed deployments"). A site without the preset goes
  live by hand, as above.
- **A change Sitefreq needs in the site's own code** (a major release's): commits pushed onto
  Renovate's branch. Renovate then leaves the branch as it is, so no newer version reaches staging,
  until it's merged, or its rebase box is ticked, which drops those commits.
- **Holding a version:** Renovate's own `allowedVersions` for `@sitefreq/*`, in the site's
  `renovate.json`.
- **Limits:** with no update waiting there's no branch, and staging stays on its last build.
  Renovate sees a new version on its next run, not at once (its dependency dashboard, if the site
  turns it on, has a box to run it now). One branch holds the highest version, so a real release overtaken by a newer
  pre-release before it went live is installed on `main` by hand. A version that brings in a
  dependency under a day old fails staging's install until that dependency is a day old; retrying
  the build then passes.
