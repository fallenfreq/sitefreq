---
id: T-294
name: "A site's Vite dev server calls port 8788, whatever the site's server is on"
epic: 'Split: a release to install'
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-160, T-163, T-251]
---

## What happens

The platform's build setup, `sitefreq()` (`client/build/sitefreq.ts`, its `config`), points Vite's
dev server's `/styles`, `/trpc`, `/auth/` and `/maintainer-docs/` at `http://localhost:8788`, where
Somefreq's dev server runs. A site whose Worker runs anywhere else can't change it: Vite merges a
plugin's config over the site's own (`mergeConfig` in its config hooks), so a site's
`server.proxy` for those addresses still ends up at 8788 (measured by the T-251 plan review,
2026-12-27, with Vite 8.0.14). Wrangler's default port is 8787; test-site's is 8789.

So a site's dev server reaches no server and the page says it couldn't load; or, on a machine
running Somefreq's dev server, it quietly gets Somefreq's pages and stylesheet (seen in the T-160
outside-site trial).

## What should happen

A site's dev server passes those addresses to the site's own Worker. To settle first: whether
`sitefreq()` takes the port, reads it from the site's `wrangler.toml` (`[dev] port`), or leaves a
site's own `server.proxy` in place.

## How to see it

Copy test-site outside the repo (`node scripts/outside-site.mjs <folder>`, `pnpm install`), start
its server (`pnpm start`, on 8789), then its Vite dev server (`pnpm exec vite`), and open the dev
server's address: the page can't load, or shows Somefreq's if its dev server is running.

## Done (2026-12-27)

The build setup reads the port from the site's Wrangler config, with Wrangler's own reader, so it's said
once and a site sets nothing in its Vite config. With none set it's 8787, Wrangler's default. The reader,
`unstable_readConfig`, may change in a Wrangler update; Cloudflare's own Vite plugin uses it too, and
`client/test/buildSetup.test.mjs` would show it. The dev server starts about half a second later; a build
doesn't load Wrangler.

Not chosen: a port given to `sitefreq()` (said twice, and wrong when forgotten); a site's own
`server.proxy` winning (each site would copy the platform's addresses); Cloudflare's Vite plugin, which
runs the Worker inside Vite's server and needs no passing on (a change of the whole dev and build setup, and its
2.x doesn't read `wrangler.toml`).

**Accepted limits:** a Worker started by hand with `wrangler dev --port` or `--config`, or serving https
(`[dev] local_protocol`), isn't followed. With no port set and 8787 taken, Wrangler moves to another
port and Vite reaches whichever Worker has 8787; with one set, Wrangler stops and says so
(`docs/sites.md`, "Its server").
