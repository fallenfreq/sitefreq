---
id: T-313
name: 'Try a pre-release on a staging copy of a site'
epic: 'Split: updating a site'
type: feature
state: started
priority:
created: 2026-12-28
completed:
related: [T-163, T-299, T-303, T-304, T-310, T-311, T-312, T-314, T-319]
---

## Who it's for and the problem

Site owners, and the platform's own work. A pre-release (T-299) is tried by installing it on the
live site, so a fault in it meets visitors, and its migrations run on live data. The owner
(2026-12-28): Cloudflare builds a branch at an address of its own, so a pre-release can be tried
there first, by a simple convention that's written down.

## Decided (owner, 2026-12-28)

- **Cloudflare's Worker Previews,** not its older version addresses, which run on the live site's
  own database. A preview has settings of its own (a `previews` block in `wrangler.toml`).
- **One fixed branch, kept by Renovate** (owner, 2026-12-29, replacing a hand-made `rc` branch
  that the landing queue (T-312) would have rebuilt): `renovate/sitefreq`, at the site's newest
  `main` plus the highest Sitefreq published, pre-release or real (Renovate's
  `ignoreUnstable: false`, `respectLatest: false`, not its `followTag`, which stays on the `rc`
  tag after a real release). Nobody runs anything, and it works for sites by people the owner
  doesn't know, on their own machines; Renovate's app pushes with its own token, so the site's
  GitHub checks run on its branch with no workaround. Sitefreq publishes the preset
  (`renovate/site.json`); a site's `renovate.json` extends it. Staging is one preview named
  `staging` whatever the branch is called, so signing in is set up once. Going live is that branch
  once it holds a real release; a "Ready for live" job in the site's checks fails on a Sitefreq
  pre-release, and the site's `main` requires it.
- **Migrations in Cloudflare's preview build** (owner, 2026-12-29), not on start-up (a Worker has
  no single start, and live's are applied by hand, with checks, on purpose) and not from GitHub (no
  Cloudflare key there). The build's key gets D1 Edit: D1's permission can't be limited to one
  database, and the build can already put up code bound to live's data.
- **Provider-neutral where it can be** (owner, 2026-12-29: change providers later without hunting):
  Renovate, the pre-release check and pnpm's settings know no host; Cloudflare's parts are the
  site's wrangler configs, the scripts that call wrangler, `cloudflare:preview` and the build
  settings, and Sitefreq's `docs/hosting.md`. Making the platform itself host-neutral is T-163's.
- **No second Cloudflare account** for staging (owner, 2026-12-29): staging is in live's account,
  sharing its daily D1 allowance, so it's filled rarely and just after midnight UTC.
- **Staging never uses the live site's data stores:** a database and pictures storage of its own,
  filled from a copy of live, so a pre-release is tried on real pages and its migrations never
  touch live.
- **The convention is Sitefreq's,** written beside pre-releases for every site
  (`docs/sites.md`, "A staging copy", and `docs/hosting.md`, "Staging"); Somefreq's own setup in
  its README.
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
- **The copy's cost (2026-12-28):** about 89,000 rows written, live about 19,000 that day: 90% of
  the free plan's daily allowance, which all the account's databases share (past it, live's
  refuses queries too). Refilling is T-319.
- **Built (2026-12-29), reviewed by a separate agent, its findings fixed** (one taken back as
  guarding nothing: naming staging's database in its migrate commands, as wrangler already refuses a
  missing config): Sitefreq's preset and
  docs; Somefreq's `renovate.json` (Sitefreq's packages only), `cloudflare:preview`, the "Ready for
  live" job, the new address. The job is a few lines in the site's workflow, given in Sitefreq's
  docs, not a command Sitefreq ships: a site could only run that once it's on a release that has it,
  and Somefreq's `main` (0.3.1) would then fail it on every push until 0.4.0. Somefreq's build key
  already had D1 Edit (Cloudflare's own docs list a build key without it). Cloudflare's form takes
  `pnpm cloudflare:preview` as the preview command without complaint; whether saving does is seen at
  the switch, and if not, the `if … fi` stays in the dashboard with the migrations inside.
- **Release age (2026-12-29):** a second finding, exempting Sitefreq's packages from pnpm's
  minimum release age, was taken back too, and was wrong: `pnpm install` lets a young version
  through by noting it, but Renovate's lockfile doesn't, so its branch's first frozen install, in
  the checks and Cloudflare's build, refused 0.4.0-rc.4 at 3 hours old. Now part of setting up "A
  staging copy" (docs/sites.md); a young dependency of a new version is an accepted limit there.
- **Done (2026-12-29):** Sitefreq's preset and docs on `main`; Somefreq's changes on `main`;
  staging's address in the dev sign-in project; "Ready for live" required by `main`'s ruleset;
  Renovate's app on Somefreq only, which made `renovate/sitefreq` with 0.4.0-rc.4. Until `rc`
  goes, the preview command builds `rc` the old way and every other branch with
  `pnpm run --if-present cloudflare:preview`, so `rc` keeps building while it's tried.
- **Left, in this order** (each step that touches live with the owner's go-ahead):
    1. Somefreq exempts Sitefreq's packages from pnpm's release age, on `main`; Renovate's branch
       takes it at its next rebase, and the T-304 session's site changes for rc.4 go on top.
    2. Staging built and signed in to at its address.
    3. The old `rc` preview and branch removed, `rc`'s addresses taken out of the sign-in project,
       and the preview command cut to `pnpm cloudflare:preview`.
    4. The owner's own look at staging, and T-310's Safari checks; then the real 0.4.0 on `main`.
