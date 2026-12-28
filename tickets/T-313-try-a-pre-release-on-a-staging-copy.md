---
id: T-313
name: 'Try a pre-release on a staging copy of a site'
epic: 'Split: updating a site'
type: feature
state: started
priority:
created: 2026-12-28
completed:
related: [T-299, T-303, T-310, T-311, T-312, T-314]
---

## Who it's for and the problem

Site owners, and the platform's own work. A pre-release (T-299) is tried by installing it on the
live site, so a fault in it meets visitors, and its migrations run on live data. The owner
(2026-12-28): Cloudflare builds a branch at an address of its own, so a pre-release can be tried
there first, by a simple convention that's written down.

## Decided (owner, 2026-12-28)

- **Cloudflare's Worker Previews,** not its older version addresses, which run on the live site's
  own database. A preview has settings of its own (a `previews` block in `wrangler.toml`).
- **One fixed branch, `rc`,** in a site's repo: one staging address, so signing in is set up once.
  A pre-release is tried by installing its exact version on `rc` and pushing; once the real release
  is out, that's installed on `main`. A newer pre-release holds the older one's change, so `rc`
  always runs the newest; the landing queue (T-312) takes turns on it
  (install, apply its migrations to staging's database, push).
- **Staging never uses the live site's data stores:** a database and pictures storage of its own,
  filled from a copy of live, so a pre-release is tried on real pages and its migrations never
  touch live.
- **The convention is Sitefreq's,** written beside pre-releases for every site
  (`CONTRIBUTING.md`, "Publishing", and `docs/hosting.md`); Somefreq's own setup in its README.
- First for Somefreq, with 0.4.0-rc.1 (T-303), and 0.4.0-rc.2 (SVG pictures) if the owner sends
  it, before either goes on somefreq.com. T-310's checks left for the owner (a sideways phone photo,
  Safari on a Mac and an iPhone) can be done there.

## Somefreq's setup (2026-12-28)

- **Answered when picked up:** Cloudflare's own address, `https://rc-somefreq.somefreq.workers.dev`
  (nothing to set up, and Cloudflare marks it for search engines to leave out). Live's pictures are
  copied too. Cloudflare can't limit preview builds to one branch, so the preview command checks
  the branch itself and deploys only `rc`. No Cloudflare Access (owner, 2026-12-28): turning preview
  addresses on gives each live version an address too, on live's data, but it can't sign anyone in,
  so it shows only what the live site already shows; staging likewise.
- **Done:** the staging database (`somefreq-staging`) and pictures storage
  (`somefreq-staging-pictures`), filled from a copy of live: every row but the sign-in sessions,
  and the four pictures, byte for byte. Somefreq's branch `t313-staging` has the `previews` block,
  the staging migrate commands (through their own config, Cloudflare's way) and the README's
  "Staging". Reviewed by a separate agent; its findings fixed. In Cloudflare: the Worker switched
  to Previews, preview builds on, the branch-checking preview command (Cloudflare wants it to name
  `wrangler preview`, so it lives in the build settings), the session secret (random, never
  shown). In the dev sign-in project: staging's callback and after-sign-out addresses.
- **How the copy was made:** `wrangler d1 export` of live (it holds up live's requests while it
  runs: a few seconds), then imported with the tables made first and their rows in the order their
  references need, as D1 refused the export's own order. Not a command yet: refilling staging
  before a trial is for when it's needed.
- **Live (2026-12-28):** all three preview secrets set without being shown (the sign-in secret and Maps key
  piped from Somefreq's local secrets file); the setup deployed on Somefreq's `main` (aa3a1c3, the
  owner's go-ahead), which turned preview addresses on; `rc` pushed with 0.4.0-rc.2 (660cd2f).
  Staging answers at `https://rc-somefreq.somefreq.workers.dev`: home, Contact (still the code
  page), "Page not found." for an unknown page, the sitemap with staging's own address, noindex,
  signing in through the dev project to the admin pages. T-311's checks done there: Root 2.135.5
  published, the list arrows point down, an SVG uploaded and served on its own address with
  scripts blocked. Found: an unknown address of several parts shows an empty page, on live too
  (T-314).
- **T-310's photo check, on staging:** a JPEG stored sideways with a turn-it tag and a GPS
  location (made by hand, as a phone would) came out upright (1200 × 1600) and with no tags.
- **Contact, a made page on live (2026-12-28):** saved unpublished, slug `contact`, the code page's
  words and links; without its `<address>`, which the editor refuses ("can't read <address>").
  Published once 0.4.0 is on live and Somefreq's code page is removed.
- **Left:** the owner's own look at staging, and T-310's Safari checks; then the real 0.4.0 on
  `main`. Later pre-releases go through `pnpm land`'s `rc`
  lane (T-312), which runs `pnpm migrate:push:staging` before `rc` moves.
