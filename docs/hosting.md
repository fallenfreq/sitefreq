# Hosting

What runs the site outside this repo, in Cloudflare. Signing in's provider is in
`docs/auth.md`, "Zitadel". Wrangler is Somefreq's devDependency, so the `wrangler` commands here
run from `somefreq/` as `pnpm exec wrangler …`.

## The Worker

- **Somefreq is one Worker**, its settings in `somefreq/wrangler.toml`: its server
  (`somefreq/server/index.ts`, the platform's server with Somefreq's settings) and its built
  pages (`somefreq/dist`). Cloudflare serves a file that's there without asking the server. There's
  no SPA setting, so any other address reaches the server, as does `/` (`run_worker_first`): it
  answers the platform's own (`/trpc`, `/auth/…`, `/styles/sf-system`, `/maintainer-docs/…`,
  `/sitemap.xml`, `/robots.txt`) and gives the app's page for the rest, which shows the page at
  that address or says there's none, drawn ahead of time where it can be (docs/sites.md, "Its
  server").
- **From `somefreq/wrangler.toml`:** the D1 binding, the variables and the runtime
  (compatibility date and flags). Secrets are kept in Cloudflare ("Settings").
- **Logs:** `pnpm logging:site` follows the Worker's (`wrangler tail`). Workers Logs keeps them in
  the dashboard (Workers → somefreq → Observability), each request with its CPU time
  (`$workers.cpuTimeMs`). The account is on the free plan: 10 ms of CPU a request; waiting on D1
  doesn't count.
- **Built by Cloudflare** (Workers Builds) from GitHub's `fallenfreq/sitefreq` on every push to
  `main`: root directory `/somefreq`, build command `pnpm -w run build`, deploy command
  `pnpm exec wrangler deploy` (the repo's own wrangler). Node comes from `somefreq/.node-version`,
  pnpm from the root `package.json`. Preview builds are off. Build watch paths: include `*`,
  exclude `tickets/*`, so a push of only tickets doesn't deploy (nothing the site builds reads
  them; it does read `docs/` and the root's Markdown files).
- **Its address:** somefreq.com, from `somefreq/wrangler.toml`'s `routes` (a custom domain:
  Cloudflare makes its DNS record and certificate). With a route set, the workers.dev address
  is off.
- **The route and dev:** `wrangler dev` gives the server the route's address (somefreq.com) in
  place of the one the browser used, unless told `--infer-origin-from-routes=false`, which
  Somefreq's `dev` command passes. The server builds its own addresses from the request's, so
  without it signing in on the dev server comes back to somefreq.com, which the provider refuses
  (T-205). A site with a route passes it too.

## D1

`somefreq`, bound as `DB`; its id is in `somefreq/wrangler.toml`. Every deployment shares it. Its migrations and how they're applied: `docs/database.md`,
"Migrations", "Applying a migration on live". Time Travel (`wrangler d1 time-travel`) puts it
back to an earlier moment.

A restore puts the design's content back but counts as a newer version, as a revert does, so no
editor tab opened before it can save on top of rows it took away (T-201's "Accepted limits").
Before restoring, note the design's version:

```sh
pnpm exec wrangler d1 execute DB --remote --command "SELECT version FROM site_design"
```

After restoring, its last step moves the design one past that version (with the noted number in
place of `N`) and forgets which tab saved last:

```sh
pnpm exec wrangler d1 execute DB --remote --command "UPDATE site_design SET made_from_version = version, version = N + 1, saved_from = NULL"
```

Every tab opened before the restore is then behind for good, however many saves follow, and its
next design save is refused and asks to reload. Setting `made_from_version` is what lets the
design record's guard take the change, as from the version the design is at. The restored
stylesheet is the one stored at that moment; if another release built it, the next admin to open
the site rebuilds it.

## Settings

Variables are `somefreq/wrangler.toml`'s `[vars]`. Secrets are set in the dashboard or with
`wrangler secret put NAME`. For development, `somefreq/.dev.vars` (copied from
`somefreq/.dev.vars.example`) holds both and overrides the variables.

| Setting                                                                                  | What it is                                                                                            |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `OIDC_*`, `APP_ORIGINS`, `SESSION_SECRET*`, `ZITADEL_PROJECT_ID`, `DEV_INSECURE_COOKIES` | Signing in: `docs/auth.md`, "Settings"                                                                |
| `ZITADEL_CLIENT_ID`, `ZITADEL_CLIENT_SECRET`, `ZITADEL_INTROSPECTION_ENDPOINT`           | The old sign-in's, unused: `docs/auth.md`, "Zitadel"                                                  |
| `GOOGLE_MAPS_API_KEY` (secret)                                                           | Somefreq's map's key, given to signed-in users. Without it only the map stops, saying it isn't set up |
| `SMTP_OUT_SERVER`, `SMTP_OUT_PORT_TLS`, `SMTP_PASSWORD` (secret)                         | Mail through Zoho, for when the app sends email; nothing reads them yet                               |

## Setting it up again

1. A D1 database (`wrangler d1 create`); its name and id go in `somefreq/wrangler.toml`.
2. Zitadel (`docs/auth.md`, "Zitadel"); its ids and the site's address go in
   `somefreq/wrangler.toml`'s `[vars]`.
3. The Worker: `pnpm exec wrangler deploy` from `somefreq/` makes it; then in its Settings →
   Builds, connect the GitHub repository with the settings in "The Worker". The domain comes
   from `routes`.
4. The secrets ("Settings").
5. The tables, Somefreq's own seed and its home page: `pnpm migrate:push:live`,
   `pnpm seed:site:live`, then from `somefreq/`
   `pnpm exec wrangler d1 execute DB --remote --file default-pages/home.sql`.
6. The design: open the site and sign in as an admin, which sets it up (docs/themes.md, "A new site's
   design"). Until then its pages show unstyled.

## Known issues

- **A preview can't sign in** (`docs/auth.md`, "Settings").
