# client

The platform's pages and editor, in Vue 3. A site builds it with its own code (`test-site/` is one)
through the build setup here, into the site's `dist/`, which the site's Worker serves with the
platform's server. It has no settings of its own. Its browser floor is Safari 17.4,
as themes are emitted in `@scope`: no compat code below it. What Safari 17.4–18.1 holds back, to simplify when the
floor rises: T-189.

## Layout

- `src/siteApp.ts`: the site's app, made from a site's settings with its own router, store and
  query client, and nothing that needs a browser (Vue's server-rendering guide's shape);
  `src/siteSettings.ts` holds the settings, for any component to read.
- `src/index.ts`: the platform's public entry, all a site imports but its start, with no start-up
  of its own (the package's `sideEffects` says only its stylesheets have any).
- `src/start.ts`: the start-up entry (`@sitefreq/client/start`), `startSite`: the app made for
  the browser, the browser's own start-up, and the app shown once its first page is ready, taking
  over a page the server answered with its drawing made ahead of time (`src/takeOver/`, T-279).
- `build/sitefreq.ts`: the build setup a site's Vite config uses (`@sitefreq/client/build`).
- Its own files import each other by `#/` paths (`imports` in `package.json`), which only the
  platform's files can use.
- `tsdown.config.ts`: the package a site installs, built into `dist/` when it's packed
  (`pnpm sitefreq:pack`). In this repo, test-site uses the
  source (`exports`); the package names the built files (`publishConfig`). tsdown, as Vue's own
  libraries build: TypeScript's compiler can't read `.vue` files, their styles or the icon font.
  The public docs are built into the package, from the repo's `docs/`, by the same plugin the build
  setup runs on the source (`plugins/docs.ts`). `dist/licenses/` holds the licences of what isn't
  under the client's own: the icon font (Apache 2.0), the copies of TipTap's commands (MIT) and the
  spec's pages among the docs (CC BY 4.0).
- `src/views/`: the pages, and `src/router/` maps addresses to them.
- `src/components/`: the platform's parts, and the editor's (`editor/`).
- `src/editor/extensions/`: what the editor (TipTap) adds to its blocks and marks.
- `src/services/`: the API's data as the pages use it, who's signed in, toasts and prompts, and
  what an error says (`errors.ts`; how failures are worded and shown: `docs/errors.md`).
- `src/editor/savedData/`: a page's saved data in the editor (docs/editor.md, "Saved data in a page").
- `src/siteData/`: the site's saved data in the app (docs/sites.md, "Its saved data");
  `src/saving/`: leaving and saving ("Saving work").
- `src/stores/`, `src/composables/`: shared state and behaviour.
- `src/trpc.ts`: the API's client, typed from its router's built types (`@sitefreq/api/appRouter`).
  Writes go through `useMutation`, so one that fails says why, as a read through `useQuery` does
  (docs/errors.md, "In the browser").
- `src/assets/`: the base styles and the icon font.
- `e2e/`: the layout checks. `test/`: the quick tests. `preview/`: the component preview.

## Adding a component block

A default component block is an entry in `src/config/editor/editorComponents.ts`. Startup joins
those with the site's own and checks them (`src/config/editor/pageComponents.ts`), and the editor
and the pages make a block of each:

- `component`: the Vue component, written to docs/design-system/components/README.md, "Writing a
  component block". Its props are its settings (docs/sites.md, "Its page components"): the build reads their types
  (`build/componentSettings/`), and `src/componentSettings/` reads what a page gives them.
- `uuid`: its unique ID, the block's name in saved pages, so it never changes.
- `alias`: the element it's written as in a page's HTML (`layout-columns`), and its name in the
  block picker. It holds a hyphen, as HTML's own custom elements must.
- `content`: what it holds, `'block*'` (blocks) or `'inline*'` (text).

## The first page

A first page that takes more than a moment (200 ms) says "Loading…" until it's drawn: the site's
page says it (docs/sites.md, "Its page"), and mounting the app replaces it. The app is mounted once
Vue Router's first navigation is done (`src/start.ts`), so the page's own code has arrived by
then. A page drawn ahead of time shows its drawing instead, which the app takes over (Vue's
hydration) with the data it was drawn from, fresh for its first minute. One that failed is mounted
too, saying why, but not one sent to sign in: the site's page
still says "Loading…" as the browser leaves. If the app's code doesn't load, the site's page
reloads, or says it couldn't load (docs/sites.md, "Its page"): the app isn't mounted. After that
a page shows its own (the editor's "Loading editor…"); later pages keep the one before until the
next is ready, as Vue Router does. With the app's or a page's code held, Playwright's WebKit drew none of it until the
code arrived, where Chrome drew it (measured 2026-12-27).

## Saving work

A page where something is edited and then saved uses `src/saving/`, so no page works these out again:

- `useLeaveGuard` asks before unsaved work is lost: by a link, Back or Forward, closing the tab or
  reloading. It waits for a save under way, and keeps the address on the page shown while it asks.
  Lint refuses Vue Router's own leave guards anywhere else.
- `saveOver` saves what someone else may have saved since it was opened: it asks before saving over
  that, and a save sent again after a lost answer is taken. What's opened is read from the server
  then, never from a kept copy (`gcTime: 0` on a query), or it would ask about your own last save. The server's half is `takesSave`
  (`api/src/domain/saveOrder.ts`), on a table with `version` and `saved_from`.

A page gives them only what's its own: whether something is unsaved, how it saves, and its
questions' words. A form that sends only the fields changed (the account's) needs no `saveOver`.

## New versions

A tab runs the version it opened. The code of the app's own pages (the editor, the admin) is in
files of their own, loaded when one is first opened; made pages come with the app. A file's name
changes with each version; a deploy replaces every file. So in a tab open from before a deploy, a
page it hasn't opened yet can't load: live answers the missing file with the site's page itself
(404 signed out, 200 signed in), which the browser refuses as code. Vite's documented fix
(`vite:preloadError`, in `src/start.ts`) shows "This page couldn't load. Refresh to try again."
with a Refresh button, which loads the new version (`src/services/errors.ts`). It never reloads by
itself, so the editor asks before unsaved edits go. Only before the app has started does the page
reload by itself, when nothing can be unsaved: just after a deploy, a file may not have reached
every server yet (docs/sites.md, "Its page").

## Checks

- Types: `vue-tsc --build --force` (`README.md`, "Checks").
- Quick tests: `test/`, in Node's runner (`pnpm test`), on the editor's own blocks with nothing
  drawn. `test/editorModules.mjs` lets Node load the editor's code: its files named without
  their ending, and its components as empty ones.
- Layout: `e2e/`, in the installed Chrome and in Playwright's WebKit (Safari's engine), against the
  test site (`test-site/`) on 8789, which each run builds and starts if needed, with a database
  of its own and a stylesheet built from the seed in memory. In each
  browser, every check runs under the root theme and again under a deliberately different test
  theme (`e2e/testTheme.ts`, never seeded), so checks state behaviour, not looks or pixels; only
  the demo page's, the theme comparison and the root theme's own looks (`e2e/root-theme/`) run
  once. The cases are on `/editor?seed=tests`. The
  demo page's snapshot fails on any move; an intended one is accepted with `--update-snapshots`.
  WebKit has its own (`webkit/`): it draws text and form controls a little differently.
  `SF_SYSTEM_CSS=<file>` checks another stylesheet. Known limits are checks
  marked expected to fail (`e2e/known.spec.ts`).
- Components: the preview built from `preview/`.

Running it and its checks, from the root: `README.md`, "Developing" and "Commands".

## Known issues

- The build setup pins `cssTarget` below the browsers that read range syntax (Safari 14, Chrome 87,
  Edge 88, Firefox 78; 2026-06-19), so the minifier keeps media queries they read. The floor has
  since been raised to Safari 17.4 (2026-10-01), which doesn't need it.
- A tab open from before a deploy calls the server as its version did, so a call that has changed
  since is refused, as tRPC words it ("New versions"). The editor's Save too: its edits stay on
  screen but can't be saved (read in the code), and a refresh asks before losing them. Fine while
  the one person editing is the one deploying (2026-11-12). Once others edit: a change to a
  call keeps its old form working for a while, and the editor could keep unsaved edits in the
  browser for a refresh to bring back.
