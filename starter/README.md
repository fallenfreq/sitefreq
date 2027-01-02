# The starter

What a new site starts as: Cloudflare's Deploy button copies it into the owner's GitHub, makes the
database, storage and queue its `wrangler.toml` names, asks for the settings its `.dev.vars.example`
lists, and builds it (docs/hosting.md, "Setting a site up"). It's a site with nothing of its own
yet: the home page's "Nothing here yet." and the admin are the start.

## Where it is

The branch `starter`, which the button's link names. Publish writes it after each full release
(`.github/workflows/publish.yml`, `publish.mjs`), once the release's packages download from npm and
it's npm's `latest`, so a pre-release never does, nor a run of an older release done again. A
starter needs a lockfile: with none, Cloudflare's build installs with bun and resolves every
dependency afresh each time. The lockfile names the release's packages as npm has them, so it's made
only once they're published, after `main` has taken the release, and `main` takes only checked
commits. A branch the workflow writes with its own token needs no key kept anywhere. Each commit is
the whole starter for one release.

## Where its files come from

`build.mjs` puts it together:

- test-site's files every site has alike, as they are (`TAKEN`); test-site is the template, so
  those files are written for any site;
- its own, in `files/`: its start and server with no settings, its `wrangler.toml` (placeholder ids
  the button replaces, no addresses: the deploy gives them), its `package.json` (the deploy, and the
  button form's descriptions), pnpm's settings, Dependabot's;
- test-site's dependencies, Sitefreq's at the release's version.

test-site's examples, the platform's checks and its dev environment are left out (`LEFT_OUT`).
Every file test-site tracks is one of the three, and the starter's `wrangler.toml` binds and runs
on what test-site's top level does, or `build.mjs` refuses; `pnpm test` runs the same check
(`test/starter.test.mjs`). So a new file in test-site, or a binding the platform adds, is placed on
purpose.

## Its checks

Every push's checks put it together with the packed archives in place of npm's versions, install
it, build, type-check, lint and test it, and check with Wrangler it would deploy
(`.github/workflows/checks.yml`). Before pushing, Publish installs the starter from its lockfile,
builds it and checks with Wrangler it would deploy.

## Accepted limits

- The button can't copy `.github/workflows/`, so a new site has no checks workflow of its own; with
  no code of its own it has nothing one would catch that the platform's checks and its own build
  don't (a failing build leaves the live version up and shows on the Logs page).
- The starter can't turn the button's "Enable Preview builds" switch off, and the form fills in
  the KV namespaces', database's and queue's names from `sitefreq-site`, whatever the project is
  named, the two namespaces' alike, so the owner's guide says to turn the switch off and name each
  (`docs/setting-up-a-site.md`).
- The branch isn't protected: anyone who can push to the repo can change what new sites copy, and
  so could a dependency's install script in the Publish job, which holds the token that pushes. Hiding
  the token from those scripts wouldn't stop them changing the starter's files before the commit,
  and a poisoned dependency reaches every site's own build anyway.
- `expect-type`, which only test-site's type checks use, comes along as an unused devDependency.
