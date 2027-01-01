---
id: T-348
name: 'The starter and its Deploy button'
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2027-01-01
completed:
related: [T-161, T-162, T-163, T-301, T-341, T-342, T-349, T-350, T-351, T-352, T-354]
---

## Who it's for and the problem

A site owner who doesn't write code has no way to start a site: test-site, the template, lives
inside Sitefreq's repo, and Somefreq was set up by hand. Cloudflare's "Deploy to Cloudflare" button
makes a site from a folder of a public repo in one form (T-163, its decisions: how a site is set
up), tried end to end on 2027-01-01 (T-163, its trials).

## What it should do

- A folder of Sitefreq's repo, `starter/` (T-163, its decisions: the starter), filled from test-site at each
  full release, never a pre-release, leaving out test-site's examples (the code page, the notes
  table and call, the example theme) and its work-only `[env.dev]` section, which names
  Somefreq's development sign-in and test-site's own database. It stands alone: outside the workspace, with Sitefreq's
  packages at their released versions.
- Its `wrangler.toml`: placeholder ids for the database and both KV namespaces (the button swaps
  them), the failed-build queue's consumer (T-341), the problem reports' limiter with the template's
  number, the `send_email` binding (T-163, its email section), and the template's
  compatibility date. No `APP_ORIGINS` or `CLOUDFLARE_WORKER_NAME` (test-site's top-level `[vars]`
  has a localhost `APP_ORIGINS`): the deploy gives both when `[vars]` doesn't name them (T-349).
- Its `package.json`: `deploy` as `sitefreq-deploy` (T-349), and a description for each
  binding, as the button's form shows two boxes that say only "Select KV namespace".
- Its `.dev.vars.example`: Zitadel's address (`OIDC_ISSUER`), the service user's key
  (`ZITADEL_SERVICE_TOKEN`) and the owner's email (`ADMIN_EMAIL`) (T-350).
- `.github/dependabot.yml` for Sitefreq's packages (T-163, its trials).
- No staging: a new site starts with it off (T-163, its decisions: staging), so no
  `[[previews.*]]` section.
- The checks workflow a site runs its own tests with on each release (T-163, its list of what
  Somefreq had set by hand).
- The button's link on Sitefreq's docs.

To find out: whether the button's copy keeps `.github/` (Cloudflare's GitHub app has no
"workflows" permission, and the trial's starter had none); whether the starter can turn the
button's "Enable Preview builds" off itself, or the guide (T-352) unticks it.
