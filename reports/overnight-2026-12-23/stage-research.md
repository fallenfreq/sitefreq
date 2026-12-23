# The platform split's later stages: what each needs settled

Research for T-160 to T-164, the placeholder tickets for the split's later stages, done overnight
on 2026-12-23 against `main` at `98591a59`. Each stage gets a section: the questions it needs
settled before it can be cut into tickets, what comparable platforms and the official docs say,
what would be Sitefreq's own, and one recommendation per question. Then the places where a
ticket's text disagrees with the findings or with another ticket, the checker's findings, and the
questions for the owner, one per item.

The web facts were read from the live pages on 2026-12-23: by four research agents (Cloudflare;
packaging and updates; signing in; theme stores and the design system), and a few by me. Each
claim carries its source. Where a source is a forum post, a search summary or the code of a
project rather than its docs, it says so. Nothing in this report was tried against a real
account.

## What has moved under the plan since it was written

The plan's text in T-160 to T-163 was written against the code of 13 October. Five agreed changes
since then reach into every later stage, and much of what follows comes from them:

1. **A site is a Worker, not a Pages project** (T-166, done and live 2026-12-14). The plan's
   Pages project, Pages Functions, one wrapper file per address, Pages Direct Upload and "No
   Workers migration is planned" (T-159) are all superseded. Cloudflare itself now says "For new
   static sites and full-stack applications, start with Cloudflare Workers"
   ([Pages overview](https://developers.cloudflare.com/pages/)), and the Pages Direct Upload page
   points new projects to "Workers Static Assets … or Direct Upload for Workers"
   ([Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)).
2. **A theme has one ID and semver releases** (T-204, agreed 2026-12-19), replacing the plan's "a
   revised theme gets a new ID" and its deferred family ID.
3. **The platform's theme releases are installed by the first admin visit after a deploy**
   (T-181), not by an install or update step, and the checks run in the admin's browser or a
   command, never on the server (T-180).
4. **The admin screens are the main way to update, as in WordPress** (owner, 2026-12-20, in
   T-162 and T-206), where the plan deferred "an in-CMS updater".
5. **The platform's own migrations started fresh**, and a site's migrations are gathered with the
   platform's into one folder (T-166).

## T-160: a release others can install

### Where a release is published

**Found.** Every comparable JavaScript platform publishes to the public npm registry:

- Payload, under `@payloadcms/*`.
- Strapi, under `@strapi/*`.
- Ghost, as `ghost` and `ghost-cli`.
- Directus, Keystone, Astro and Nuxt.

(Registry data read by the packaging agent; the projects' install pages:
[Payload](https://payloadcms.com/docs/getting-started/installation),
[Strapi](https://docs.strapi.io/cms/installation/cli), [Ghost-CLI](https://docs.ghost.org/ghost-cli),
[Astro](https://docs.astro.build/en/install-and-setup/).)

npm's trusted publishing publishes from GitHub Actions over OIDC, "eliminating the need for
long-lived npm tokens". It works only on cloud-hosted runners and needs npm 11.5.1 or later. It
adds provenance by itself for a public package built from a public repo
([trusted publishers](https://docs.npmjs.com/trusted-publishers)). pnpm does the same: "Under
trusted publishing, pnpm attaches provenance to a public package from a public repository on its
own" ([pnpm publish](https://pnpm.io/cli/publish)).

A version number can never be used twice: "Once `package@version` has been used, you can never
use it again". Unpublishing after 72 hours needs no dependents, fewer than 300 downloads a week
and a single owner ([unpublish policy](https://docs.npmjs.com/policies/unpublish)).

**Recommendation.** The public npm registry under the `@sitefreq` scope, published by a GitHub
Actions workflow with trusted publishing. It's the convention for this exact problem, and a later
stage needs it: Cloudflare's Deploy button (T-163) only takes a site repo that is "fully isolated
… including any dependencies", so a new site's repo must get the platform from a registry, not
from this repo. Sitefreq's own part is only which packages are public: `somefreq` and `test-site`
stay private. The alternative, GitHub Packages, would tie installs to GitHub accounts; I didn't
research it further. **Depends on the owner's licence question (Q1).**

### How many packages, and how they're versioned

**Found.** Payload and Strapi keep every package on one version:

- Payload: all `@payloadcms/*` at 3.97.0, and `@payloadcms/next` peer-depends on the exact
  `payload` version, released by its own tool.
- Strapi: all at 5.67.0, released by Nx release, whose default for a group is "fixed": "All
  projects in the group share the same version number"
  ([Nx release groups](https://nx.dev/docs/guides/nx-release/release-groups)).

Directus, Keystone and Astro version each package on its own (their Changesets settings). On
`pnpm publish`, pnpm turns `workspace:*` into the exact version (`1.5.0`) and `workspace:^` into
`^1.5.0` ([pnpm workspaces](https://pnpm.io/workspaces)).

Sitefreq already releases fixed, with one exception. `pnpm release` writes one version into the
root and every `@sitefreq/` package except the design system, which carries the spec's own
version (`api/scripts/release.ts`).

**Recommendation.** Keep today's packages and today's `pnpm release`, which already works the way
Payload's and Strapi's releases do; add only the publishing. `workspace:*` between the platform's
packages becomes an exact pin on publish, which gives the plan's "one coordinated, exactly pinned
platform release" with no extra tool. Changesets or Nx would only repeat what `pnpm release`
does.

### The patches and package settings a site never receives

**Found.** pnpm reads `patchedDependencies` and `packageExtensions` only from the project's own
`pnpm-workspace.yaml` ([pnpm package.json](https://pnpm.io/package_json),
[pnpm settings](https://pnpm.io/settings/dependency-resolution)). npm's native patching RFC
states the rule outright and says pnpm v10 works the same way: "patchedDependencies is honoured
only in the root package.json of a project", and consumers of a published package "never apply
its patches" ([npm RFC 0053](https://github.com/npm/rfcs/blob/main/implemented/0053-native-dependency-patching.md)).
pnpm's own docs don't say this in one sentence; the conclusion rests on the RFC and on pnpm's
"top-level manifest" wording.

So a site installed from npm gets:

- **Neither patch.** The platform's two patches (`@tiptap/core` and `vue-router`) never reach it.
- **No `recast` extension.** That extension is needed by the build setup a site runs:
  `client/build/sitefreq.ts` imports `client/plugins/piniaHMR.ts`, which needs `recast`.

Getting round this by bundling doesn't work. Vue Router must be one copy shared with the site:
"They both need to use the same Vue Router, otherwise the symbols used by `provide`/`inject`
won't match" (a Vue Router contributor in
[vuejs/router#2226](https://github.com/vuejs/router/issues/2226)). Tiptap's packages peer-depend
on exact versions of each other, and a second ProseMirror copy breaks the editor (ProseMirror's
author on [discuss.prosemirror.net](https://discuss.prosemirror.net/t/rangeerror-adding-different-instances-of-a-keyed-plugin-plugin/4242);
a forum answer, not a doc). An npm alias "works only on your project and does not rename packages
in transitive dependencies" ([npm install](https://docs.npmjs.com/cli/v11/commands/npm-install)).

**Recommendation.** A release that needs no settings in the site. Before T-160 is cut, each patch
goes one of two ways:

- **Fixed upstream.** The owner's rule is to upgrade a library before working around it.
- **Moved into the platform's own code.** Both libraries have a supported way to do this:
  - Tiptap lets an extension supply commands.
  - `createRouter` takes any history object.

The `recast` gap is fixed by declaring `@babel/parser` as a dependency of the client, which a
site's install does read. Whether each patch's behaviour can be had through the library's API is
to check per patch; I didn't try it.

The alternative is a site template that carries the patches in its own `pnpm-workspace.yaml`.
Every update would then have to change those site files too, which an update pull request
(T-162) can't do. I don't recommend it.

### Peer dependencies and the build setup in JavaScript

**Found.** The convention holds:

- **Vue libraries peer-depend on Vue.** pinia: `vue ^3.5.11`; @tanstack/vue-query:
  `vue ^2.6.0 || ^3.3.0`.
- **Vite plugins peer-depend on Vite.** @vitejs/plugin-vue: `vite ^5–^8`.
- **Peers install themselves.** npm 7 and later install peers by default
  ([package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)); so does pnpm,
  where `autoInstallPeers` defaults to true.

Node "refuses to handle TypeScript files inside folders under a `node_modules` path", and "The
limitation to private packages should never be lifted" ([Node TypeScript](https://nodejs.org/api/typescript.html)).

**Recommendation.** As T-160 already says: `vue`, `vue-router`, `pinia`, `@tanstack/vue-query`
and `vite` as peers, and every published file as JavaScript with its types. Nothing to decide.

### Checking a package before it's published

**Found.** There are standard tools for the plan's "complete archives, strict public types and
declared dependencies":

- [publint](https://publint.dev/docs/): "a linter that checks npm packages to ensure the widest
  compatibility across environments".
- [@arethetypeswrong/cli](https://github.com/arethetypeswrong/arethetypeswrong.github.io): "Tool
  for analyzing TypeScript types of npm packages", across Node's and bundlers' module resolution.

**Recommendation.** Both run on the packed archives in the platform's checks. On top of them,
Sitefreq adds its own check: a throwaway site installed from the packed archives outside the
workspace (the plan's acceptance check, below in T-161). That's better than a home-made
exports check (the owner's "standard tools over our own checks").

### What T-160 includes of the theme store

**Found.** T-160's text says nothing of a store, and T-159 defers "Theme-store
website/integration". Yet three agreed tickets hand T-160 parts of one:

- **T-204** says "Until the store exists (T-160), Root and Dark name Sitefreq", and accounts
  "are built with the store".
- **T-179** waits on T-160 to give the theme schema "a public address", and says "The check that
  refuses a changed released theme comes with T-160".
- **T-180** names "the store, T-160" for when releases can travel.

How stores do the same jobs:

- **Publisher identity.**
  - VS Code: an ID that "cannot be changed once created", plus a verified badge earned by
    proving domain ownership
    ([publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).
  - npm: a scope per user or organisation ([scopes](https://docs.npmjs.com/about-scopes)).
- **Version numbers never reused.**
  - npm: never.
  - VS Code: a deleted version "can't reuse this version number".
- **Updates arrive off.** On Shopify, "The updated theme is installed as an unpublished theme in
  their theme library. The parent theme is not modified", and theme-editor settings carry over
  ([Shopify theme updates](https://shopify.dev/docs/storefronts/themes/store/success/updates)).
  That is T-204's design: a new release installed off, switched in by the admin.
- **Checks at upload.**
  - Ghost: "When a theme is uploaded in Ghost Admin, it is automatically checked with GScan" and
    "any fatal errors will prevent the theme from being used" ([GScan](https://docs.ghost.org/themes/gscan)).
  - WordPress.org: themes "have to pass the Theme Check plugin without errors"
    ([Theme Check](https://make.wordpress.org/themes/handbook/review/theme-check-plugin/)).
  - Both are T-180's install checks.

For the schema's address: JSON Schema recommends an absolute URI in `$id`, and "those identifiers
are not necessarily network-addressable" ([structuring](https://json-schema.org/understanding-json-schema/structuring)).
VS Code links a file to its schema by `$schema` ([VS Code JSON](https://code.visualstudio.com/docs/languages/json)).
A CDN serves each npm version at a fixed address, permanently:

- **jsDelivr** caches exact versions forever, and keeps serving a version even if it is later
  removed from npm ([jsDelivr](https://github.com/jsdelivr/jsdelivr)).
- **unpkg** says exact versions are "permanent" ([unpkg](https://unpkg.com/)).

**Recommendation.** The store stays its own later epic, as T-159 has it. T-160 takes only the
three small pieces a public release needs:

1. **Root and Dark name Sitefreq as their author**, as T-204 says.
2. **The released-version check.** This is T-204's version check, already planned in T-180's
   Part 3.
3. **The schema at a public, versioned address.** Today that's the exact-version jsDelivr address
   of the published file, as
   `https://cdn.jsdelivr.net/npm/@sitefreq/api@2.1.0/themes/theme.schema.json`. A theme file
   then names the schema of the release it was made on, which fits T-206's `engines`, and no
   Sitefreq service has to run. A Sitefreq domain can take over when the store exists.

Today `api/package.json`'s `files` leave out `themes/`, so the schema and Root and Dark aren't in
the package yet. T-160 already lists `migrations/` and `scripts/` as missing for the same reason.
**This is Q2, for the owner.**

### Older text in T-160 that no longer holds

- **The per-address wrappers and Pages handlers are gone.** The plan's
  `functions/trpc/[[trpc]].ts`-style wrappers and "Pages handlers import `../../dist`" went with
  T-166's one server entry. `api/functions_src` and `api/client_dist` no longer exist.
- **The icon font gap is closed.** The font is now beside its CSS, which names it by a relative
  `url(./MaterialSymbolsRounded.woff2)` (`client/src/assets/material-symbols.css`), so Vite
  resolves it. T-160's first "Seen since the plan" item guessed as much, and the plan's gap about
  the font's fixed address is closed.
- **`@cfp/platform` is a placeholder.** The packages are named `@sitefreq/*`, as T-160 already
  notes.

## T-161: Somefreq as an outside site

### How Somefreq leaves with its history

**Found.** git's own docs say not to use filter-branch: "its use is not recommended. Please use
an alternative history filtering tool such as git filter-repo"
([git-filter-branch](https://git-scm.com/docs/git-filter-branch)). filter-repo's
`--subdirectory-filter` "treat[s] that directory as the project root". Its `--path` doesn't
follow renames, "so you may need to specify multiple paths", and it changes every commit ID
([git-filter-repo](https://github.com/newren/git-filter-repo/blob/main/Documentation/git-filter-repo.txt)).

**Recommendation.** `git filter-repo --subdirectory-filter somefreq` on a fresh clone. Somefreq's
files came from `client/` and `api/` in T-157 and T-166, so the history before those moves is
only kept if those earlier paths are listed too (`--path` per path). Whether that older history
is worth carrying is small: it stays in this repo either way.

### How Somefreq gets the platform

**Found.** The Deploy button's limits apply here too. A site is a repo of its own that must be
"fully isolated … including any dependencies"
([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)).

**Recommendation.** Somefreq depends on the published `@sitefreq/*` versions, pinned exactly, as
every site will. Installing from npm is the plan's "install exact archives … with no source
aliases, workspace links or checkout access" done the way a real site does it. A release can be
tried on Somefreq before others get it by publishing it under a pre-release tag
(`npm publish --tag next`, [npm dist-tag](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag)),
so `latest` only moves once Somefreq works on it. Somefreq can't leave this repo until T-160 has
published once: the order the stages already have.

### Checks before anything goes live

**Found.** Today a push to `main` deploys through Workers Builds without waiting for any check
(`docs/hosting.md`, "The Worker"). Workers Builds runs the site's own build and deploy commands,
"using the package manager of your choice"
([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
A build that fails deploys nothing. The free plan has 3,000 build minutes a month
([limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)).

**Recommendation.** Somefreq's build command runs its own fast checks first (type check and
tests, then the build). It stays on Workers Builds, the path every site set up by the Deploy
button will be on, so Somefreq keeps being "a site like any other". The browser checks stay in
the platform's repo against its test site (T-158), where they already run.

The alternative is a GitHub Actions workflow that runs the checks and then deploys, which
needs a Cloudflare API token stored in GitHub. It's the stronger gate, as browser checks could
run before a deploy too, but it would make Somefreq's deploy path unlike any other site's.

### The plan's independent-site check

**Found.** The plan wants a site built "outside the workspace" with different branding, an empty
configuration, a site-owned component and its own database. T-158's test site covers the same
cases, but inside the repo.

**Recommendation.** Two sites make the plan's check:

- **Somefreq**, which has its own branding and components.
- **A copy of the new-site template** (T-163, which has empty settings), installed from the
  packed archives in the platform's checks.

No third test site is needed.

## T-162: updating a site

### What an update is, for someone who doesn't write code

**Found.** WordPress updates itself:

- **Minor releases install automatically**: "Automatic background updates were introduced in
  WordPress 3.7" ([upgrading](https://developer.wordpress.org/advanced-administration/upgrade/upgrading/)).
- **The database is upgraded on an admin visit.** When the stored `db_version` is behind, the
  next admin visit is sent to the "Database Update Required" screen. Visitors aren't redirected:
  none of the front-end files read it (read in WordPress's code, `wp-admin/admin.php` and
  `wp-admin/upgrade.php`).

The other platforms all use a command or an image:

- **Ghost:** `ghost update` from its CLI, which checks the theme against a new major first
  ([update](https://docs.ghost.org/update-major-version)).
- **Strapi:** `npx @strapi/upgrade` ([upgrade tool](https://docs.strapi.io/cms/upgrade-tool)).
- **Directus:** a new Docker image ([upgrading](https://directus.com/docs/self-hosting/upgrading)).

Each assumes someone at a terminal or a server.

A Sitefreq site is code built from a repo. Nothing on Cloudflare can change a deployed Worker's
code without a deploy. With the setup T-163 recommends, each site is its own GitHub repo with
Workers Builds, and an update is a change to the platform's version in that repo. The standard
tool for that is an update pull request:

- **Dependabot is built into GitHub.** It supports pnpm v7 to v12
  ([supported ecosystems](https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories)).
  With `groups`, "All updates for dependencies that match a rule are combined in a single pull
  request" ([dependabot.yml](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file)).
- **Renovate does the same** and can merge by itself ([Renovate](https://docs.renovatebot.com/configuration-options/)).

Neither Payload's templates nor Cloudflare's ship either one (checked in their repos), so setting
one up for site owners would be Sitefreq's own.

**Recommendation.**

1. **The update pull request.** The new-site template carries a Dependabot setting that puts
   every `@sitefreq/*` package in one group, pinned exactly. Each release then becomes one pull
   request in the site's repo.
2. **The admin screens.** They show that an update is waiting, with T-206's warnings for it (next
   question). The admin starts the update by merging the pull request on GitHub: one button, on
   an account they already have, since the Deploy button made the repo there.
3. **The deploy.** Workers Builds builds and deploys the merge, running the migrations first
   (below).
4. **The first admin visit after the deploy.** It installs the new theme releases and rebuilds
   the stylesheet (T-181, T-201): WordPress's "Database Update Required" visit, and already
   agreed.

The CMS holds no GitHub or Cloudflare credentials, which keeps the plan's limit. No update
merges by itself: the plan defers "unattended fleet updates". WordPress's automatic minor updates
are the precedent if the owner wants that later, with Dependabot or Renovate merging patch
releases automatically.

The alternative is an "Update" button in the CMS that commits the change through GitHub's API.
It needs a GitHub token stored in every site, which the plan rules out. **This is Q3, for the
owner.**

### How the update screen gets the new release's build

**Found.** T-162 leaves this open: the warnings the new release's build would add have to be
worked out by that release's code, before it's deployed.

- **jsDelivr** serves any npm version's files at a fixed address and keeps them "from our
  permanent storage" even after an unpublish. It advises exact versions, not tags, in production
  ([jsDelivr](https://github.com/jsdelivr/jsdelivr)).
- **Version URLs**, the other way, run "one uploaded version against your production resources"
  ([Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)).
- **Previews** "do not inherit production settings" ([Previews](https://developers.cloudflare.com/workers/previews/configuration/)).
- **Neither can sign in**: a preview's address isn't registered with the sign-in provider
  (`docs/auth.md`, "Settings").

**Recommendation.** The admin screen loads the new release's builder from its exact-version
jsDelivr address and runs it in the admin's browser against the themes that are on, which is
where the build runs today. That needs two things:

- **The builder published as a file a browser can load**, with its own dependencies.
- **The site allowing that one address.**

The risk is a third-party service. If jsDelivr can't be reached, the screen says the warnings
couldn't be worked out, and the admin chooses whether to go on. Whether the admin can then go on
is the owner's call when the screen is designed. A preview of the new release is the
alternative; it can't sign in and touches live data, so I don't recommend it.

### When the migrations run

**Found.** Cloudflare's own D1 templates run migrations as the deploy's first step:

- `d1-template` has `"predeploy": "wrangler d1 migrations apply DB --remote"`.
- `saas-admin-template` does the same.

(Their `package.json` files on [cloudflare/templates](https://github.com/cloudflare/templates).)
The Deploy button's page says: "If you would like to run migrations as part of your setup, you
can specify this in your `package.json` by running your migrations as part of your `deploy`
script" ([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)).

But the token Workers Builds makes by itself has no D1 permission. Its list is Account Settings,
Workers Scripts, Workers KV, Workers R2, Workers Routes, User Details and Memberships
([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
That bears out T-203's "Cloudflare's build token has no D1 permission". A token of the owner's
own can be chosen instead. Which token the Deploy button's builds get isn't documented.

On failure, wrangler rolls back only the failed migration
([D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/)). A rollback of
the Worker leaves D1 as it is: "Resources connected to your Worker will not be changed during a
rollback" ([rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)).
Time Travel restores to any minute in the last 7 days on the free plan, overwriting the database
([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)).

D1 has no documented way to run migrations from inside a Worker. Drizzle's D1 migrator reads its
files from disk with `node:fs` (its source), so it can't run there either. Ghost
(knex-migrator on boot), Directus (`directus bootstrap` before start) and Payload
(`prodMigrations`, "may slow down serverless cold starts") all migrate from the running app
([Payload migrations](https://payloadcms.com/docs/database/migrations)). For Sitefreq that would
be a mechanism of its own, with a lock between Workers.

**Recommendation.** Cloudflare's convention: the site template's deploy runs
`sitefreq-migrations && wrangler d1 migrations apply DB --remote` before `wrangler deploy`. The
platform's migrations follow expand and contract: a change that would break the running code
first adds the new form beside the old, and removes the old one in a later release ("a pattern
to implement backward-incompatible changes to an interface in a safe manner",
[ParallelChange](https://martinfowler.com/bliki/ParallelChange.html)). Migrating before the code
then never breaks the code still running, and rolling the code back stays safe, which T-162's
plan already asks for in words.

**The open part is the token.** Whether the Deploy button's build token can write to D1 needs a
practice account (T-163 already needs one). If it can't, the setup has to give the build a token
with D1 permission. Migrating on the first admin visit, as WordPress does, is the fallback; it
would leave visitors on the new code before the migration has run.

### Older text in T-162 that no longer holds

- **Theme releases.** "A new version of a theme arrives with a new ID and the same class" is
  T-177's model, which T-204 replaces with one ID and versions. T-204's own "What it changes"
  list doesn't name T-162.
- **Who installs new themes.** The plan's step 3, "imports newly bundled themes as instructed by
  that release", gives way to T-181's first admin visit. T-162's own text says so in its T-206
  paragraph, but the steps below it still say otherwise.
- **The CMS updater.** The plan's "The CMS does not need … an in-app updater" (T-159) meets the
  owner's 2026-12-20 "the main way will be the admin screens, as in WordPress". The
  recommendation above keeps both: the screens show and start an update; GitHub and Cloudflare
  carry it out.
- **Migration paths.** "`api/wrangler.toml` records `migrations/*/migration.sql`" is now
  `somefreq/wrangler.toml` with `migrations_pattern = "gathered/**/migration.sql"` (T-166).

## T-163: setting up a new site

### How a site owner who doesn't write code starts one

**Found.** Cloudflare's Deploy to Cloudflare button is its documented way to put a Worker app
into someone else's account
([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)):

- **It copies the repo to the owner.** "Cloudflare clones your source repository into the user's
  GitHub/GitLab account".
- **One setup page.** Owners set the "repository name, Worker name, and required resource names
  in a single setup page".
- **It builds, deploys and provisions.** It builds with Workers Builds, and D1 is among the
  resources "automatically provisioned and bound to the Worker".
- **It asks for secrets.** "Worker secrets can be defined in a `.dev.vars.example` or
  `.env.example` file". A `cloudflare.bindings` field in `package.json` gives each one a
  description.

Its limits:

- **Workers only.**
- **GitHub or GitLab only.**
- **"Repositories must be public".**
- **"Cloudflare does not fully support monorepos".**

The plan's own answer, a local installer, runs in a terminal, which T-163 itself notes fails the
README's "Who it's for".

Cloudflare's self-managed OAuth (launched 2026-06-03) would let a Sitefreq-hosted page act in a
user's account. It offers the Authorization Code flow with account selection on the consent
screen; a public client needs Sitefreq's domain verified
([create an OAuth client](https://developers.cloudflare.com/fundamentals/oauth/create-an-oauth-client/)).
Sitefreq would then run a service holding tokens to its users' accounts, which the plan defers.

**Recommendation.** The Deploy button, on a public new-site template repo of the platform's.

- **What Cloudflare does:** the copy, the database, the build, the deploy and the secrets page.
- **What Sitefreq makes:**
  - **The template**: a site with empty settings, the Dependabot setting from T-162 and the
    deploy script with its migrations.
  - **The first visit's setup screen**: T-181, which installs the themes and the starter
    choices in the admin's browser, as T-180 has the checks run.
  - **The secret handling** (next question).

The plan's local installer and its remote-binding transport (`getPlatformProxy`) are then not
needed. Remote bindings are now generally available
([changelog](https://developers.cloudflare.com/changelog/post/2025-09-16-remote-bindings-ga/)),
so it would still work as a developer's command. The template repo's name is new vocabulary for
the owner. **This is Q4, for the owner.**

### The session secret, which nobody should have to make up

**Found.** The Deploy button asks the person to type each secret, and `SESSION_SECRET` is 32
random bytes (`docs/auth.md`, "Settings"). WordPress has met this exact problem. When `wp-config.php`
doesn't define its keys, `wp_salt()` generates them, `wp_generate_password( 64, true, true )`,
and saves them in the database with `update_site_option`
([wp_salt](https://developer.wordpress.org/reference/functions/wp_salt/)).

**Recommendation.** The same: when `SESSION_SECRET` isn't set, the server makes one on first use
and keeps it in the site's database. The setting still wins when it is set, as on Somefreq. The
trade is that anyone who can read the database can read the key. On Cloudflare that is the same
account that holds the settings, so little changes. This touches signing in's design
(`docs/auth.md`), so it needs a review of its own before code. **This is Q5, for the owner.**

### Signing in: what can't be automated

**Found.** Zitadel can't be set up without someone's hands:

- **Instances.** A Zitadel Cloud instance is made by hand in its portal ("Click Create Instance
  on your dashboard", [quickstart](https://zitadel.com/docs/guides/start/quickstart)). The API
  that can create one is "only available for ZITADEL Self-Hosted deployments"
  ([System API](https://zitadel.com/docs/guides/integrate/zitadel-apis/access-zitadel-system-api)).
- **The setup tool's own app.** The device sign-in the plan uses starts with making a Native app
  by hand and copying its client ID
  ([device authorization](https://zitadel.com/docs/guides/integrate/login/oidc/device-authorization)).
- **Registering an app by API.** "Dynamic client registration is disabled by default", and
  turning it on is itself an instance owner's action
  ([dynamic registration](https://zitadel.com/docs/guides/integrate/dynamic-client-registration)).
- **Tokens.** Personal access tokens are for service accounts only, made by hand
  ([PAT](https://zitadel.com/docs/guides/integrate/service-accounts/personal-access-token)).
- **The free plan.** It lists 1 instance, 100 daily active users and "Administrators 1"
  ([pricing detail](https://zitadel.com/pricing/detail)).

The site's address must also be known before its sign-in app can be registered, and before
`APP_ORIGINS` can be set. On the Deploy button that address is only known once the Worker
exists.

Every comparable self-hosted platform keeps accounts in its own database: WordPress, Ghost,
Payload ("By default, Payload provides an auth-enabled `User` Collection",
[Payload auth](https://payloadcms.com/docs/authentication/overview)), Strapi and Directus. Better
Auth runs on D1 with the binding passed straight in (`database: env.DB`) and has a passkey plugin
([Better Auth database](https://better-auth.com/docs/concepts/database.md),
[passkey](https://better-auth.com/docs/plugins/passkey)). Lucia "was deprecated in March 2025"
([lucia-auth.com](https://lucia-auth.com/)). Cloudflare Access with the owner's Cloudflare
account as its login is another way. A Worker-level policy protects every address of the Worker,
not one part of it ([Workers and Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)),
and the free plan still asks for payment details at sign-up, so it doesn't fit a public site
with an admin area.

**Recommendation.** A new site's own accounts, stored in its database (Better Auth on D1, with
passkeys), as the default sign-in. It's the way every comparable platform does it, and the only
way found to reach setup with no steps outside Cloudflare. Zitadel stays supported for a site
that brings it, as Somefreq does. This changes an agreed boundary of the plan ("Cloudflare for
hosting/database and Zitadel for identity") and a large designed part (`docs/auth.md`).
**So it is Q6, for the owner, with the alternative:** keep Zitadel as the only sign-in and
accept a short guided list of steps in Zitadel's console. On the free plan that's at least the
instance, an app and the admin's role.

### Who becomes the first admin

**Found.** Platforms do one of three things:

1. **Whoever reaches the first page first.** WordPress, Ghost, Payload, Strapi and Home
   Assistant leave the first-user form open. An unfinished WordPress install has been taken over
   by scanners: "an attacker can swoop in and finish the user's installation for them"
   ([Threatpost, 2017](https://threatpost.com/attackers-using-automated-scans-to-takeover-wordpress-installs/126815/);
   a news report, not a doc).
2. **An admin email given in the settings at install.** Directus (`ADMIN_EMAIL`,
   [config](https://directus.com/docs/configuration/general)), Discourse and Grafana.
3. **A one-time secret.** Jenkins prints one to its logs, "entered in the setup wizard … before
   you can access Jenkins's main UI" ([Jenkins](https://www.jenkins.io/doc/book/installing/linux/)).

The plan's rule, "not the first public visitor", rules out the first.

**Recommendation.** A setup code, the Jenkins pattern without the logs. The Deploy button's
secrets page asks the owner to choose a setup code, described as "a password you'll type once on
your new site". The first visit's setup screen asks for it before anyone becomes admin. That's
one typed value, no copying, and nobody else can claim the site. If the owner keeps Zitadel (Q6),
the plan's "confirmed signed-in human" stands instead.

### Older text in T-163 that no longer holds

The ticket opens by noting T-181, but its plan text still describes the earlier design:

- **Pages calls.** It calls the Pages API: `POST /accounts/{account_id}/pages/projects`, Direct
  Upload and the `wrangler pages deploy` step.
- **The Deploy button set aside.** It rejects "the Workers-only Deploy button". The site is a
  Worker now (T-166), so that reason has gone.
- **Who installs themes.** Its installer imports themes itself and applies the starter choices
  from Node, where T-181 and T-180 have the first admin visit do it in the browser.
- **The owner guide's updates.** Its "Manual platform updates" tells the owner to change
  versions and import themes by hand, against T-162 and T-181.

## T-164: the design system on its own

### What moves, and what stays

**Found** (counted on `main`):

- **The glossary.** `design-system/glossary.ts` holds 77 terms: 50 of kind `spec`, 18 `css`,
  6 `editor` and 3 `root-theme`. The last 9 are the platform's, as T-164 says.
- **The docs.** `docs/design-system/` holds the root theme's pages (`themes/root-theme/`) and
  the maintainers' pages, which are the platform's.
- **The /docs pages.** The platform shows the spec's pages from this repo's `docs/` folder
  (`client/src/utils/docs.ts`). After the move, the platform needs them from the design system's
  package instead.

The specs that share terms keep one definition and link to it. WHATWG's Infra "aims to define the
fundamental concepts upon which standards are built" for other specs to reference
([Infra](https://infra.spec.whatwg.org/)). W3C's webref gathers each spec's definitions for
cross-linking ([webref](https://github.com/w3c/webref)).

**Recommendation.**

- **The spec, its validator, its data and its 68 spec and CSS terms move.** The 9 platform terms,
  the root theme's pages and the maintainers' pages stay.
- **The platform's glossary keeps its 9 terms and links to the spec's for the rest**, the Infra
  model T-164 already points to ("the platform's refer to them rather than repeat them").
- **The spec's Markdown pages ship inside the design system's npm package.** The platform's
  /docs then shows exactly the spec version it runs, through the package's exports, as CLAUDE.md
  asks of the package now.
- **The docs rules are split.** The rules that apply to spec pages (`docs/README.md`'s kinds
  table, the page checks, the glossary lint) go with the spec repo, and the platform's rulebook
  cites them.

### Moving it with its history

**Found.** The same tools as for Somefreq (git filter-repo, `--path` per path). npm names a
package by its name and version alone, wherever its repo is
([package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)). A trusted-publisher
connection can't be moved. "Existing trusted publisher connections cannot be changed", and
`repository.url` "must exactly match your GitHub repository"
([trusted publishers](https://docs.npmjs.com/trusted-publishers)).

**Recommendation.**

- **The history.** `git filter-repo` with `--path design-system --path docs/design-system`, plus
  the earlier paths the files had before T-151.
- **The package.** The name `@sitefreq/design-system` and its version carry on unchanged.
- **The release.** The platform's `pnpm release` stops writing the design system's version.
- **The dependency.** The platform depends on the design system by exact version, as on any
  other package.
- **Publishing.** The npm trusted-publisher connection is made again for the new repo, as part
  of the move.

### How a spec is versioned and licensed

**Found.**

- **Versions.**
  - CSS levels each module separately, and each level is "a superset of any lower level"
    ([CSS snapshot](https://www.w3.org/TR/css-2024/)).
  - The W3C Design Tokens format versions by date (2025.10, its first stable version,
    [DTCG report](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/)).
  - Sitefreq's design system already has semver of its own, raised by T-206's rules: a removal
    is a major.
- **Licences.**
  - Specs and docs commonly use CC BY 4.0 for their text: WHATWG, and Google's developer docs,
    which pair it with Apache 2.0 for code ([Google site policies](https://developers.google.com/site-policies)).
  - Code libraries of design systems use MIT or Apache 2.0 (Open Props, Pico, Web Awesome
    MIT; Material Apache 2.0).
  - Tailwind keeps its docs closed: "not licensed under an open-source license"
    ([tailwindcss.com repo](https://github.com/tailwindlabs/tailwindcss.com)).

**Recommendation.** Keep the design system's semver: it already fits npm and T-206. The licence
is the owner's decision, folded into Q1. When it moves, the design system could also export its
tokens in the Design Tokens format, which Style Dictionary 4 reads
([Style Dictionary](https://styledictionary.com/info/dtcg/)) and Open Props already exports. That
would help other projects adopt it, but it's a new idea: parked here, not a question.

## Where the tickets disagree

| Where                                  | What it says                                                                | What disagrees                                                                                                                           |
| -------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| T-159's outcome; T-160, T-162, T-163   | Pages, Pages Functions, Direct Upload, "No Workers migration is planned"    | T-166: one Worker with static assets, live since 2026-12-14; Cloudflare's own docs now point new projects to Workers                     |
| T-163, "Adapter responsibilities"      | The Workers-only Deploy button doesn't fit                                  | The site is a Worker now; the button is the closest fit found (T-163 above)                                                              |
| T-162, opening; T-159's theme table    | A new theme release has a new ID; "Update the platform: import new IDs"     | T-204: one ID, semver releases. T-204's "What it changes" names T-159 but not T-162                                                      |
| T-162 plan step 3; T-163 installer and guide | The update or installer imports bundled themes                         | T-181: the first admin visit after a deploy installs them, in the browser (T-180)                                                        |
| T-159, "Explicitly deferred"           | No in-CMS updater                                                           | T-162 and T-206: the admin screens are the main way to update (owner, 2026-12-20). Reconciled by Q3's recommendation                     |
| T-159, "Explicitly deferred"; T-160    | The theme store is deferred; T-160 mentions none                            | T-204, T-179 and T-180 hand T-160 the store's accounts, the schema's address and the released-theme check (Q2)                           |
| T-159's outcome; T-163                 | Zitadel is the identity provider; setup automates it                        | Zitadel needs hand steps that can't be automated (Q6); the README's "Who it's for" says no setup step needs a super user's skills         |
| T-203; T-201's "Accepted limits"       | Cloudflare's build token can't write to D1                                  | True of the token Workers Builds makes by itself; a token of the owner's own can be chosen. Which token the Deploy button's builds get isn't documented |
| T-180, "To settle in Part 3"           | A release kept with unsupported values carries the running platform's `engines`, so another site may refuse it | Its own conflict, already flagged there for when releases travel; this research adds nothing to it |

## The checker's findings

(Filled in below once the separate check is done.)

## Questions for the owner

One per item, in the order the stages come. Each says what I found, why it matters and what I
recommend.

**Q1. Licence and visibility (T-160, T-164, and T-122's open question).** Found: every
comparable platform's packages are public on npm. Most are MIT (Ghost, Payload, Astro); WordPress
is GPL, and it requires its directory's themes to be GPL-compatible. Directus moved to a
source-available licence that bars "Competing Use". The Deploy button needs the new-site
template's repo to be public. Why it matters: publishing to npm, provenance and the Deploy button
all assume public code, and a licence can't easily be narrowed once releases are out.
Recommended: a public repo, MIT for the platform's and the design system's code, and CC BY 4.0
for the spec's text. It's the commonest pairing among the projects found, and it leaves themes
free of licence terms. The alternative is a source-available licence like Directus's, if
stopping others from hosting Sitefreq for money matters more.

**Q2. What the first public release includes of the theme store (T-160).** Found: T-160 says
nothing of a store and T-159 defers it. T-204, T-179 and T-180 still name T-160 for the store's
accounts, the schema's public address and the released-theme check. Why it matters: without a
decision, T-160 can't be cut, or it grows a store. Recommended: the store stays a later epic.
T-160 takes only three things: Root and Dark naming Sitefreq as their author, T-204's version
check (already in T-180's Part 3), and the schema at its exact-version jsDelivr address. Those
three tickets then get a line saying so.

**Q3. How a site owner updates (T-162).** Found: WordPress updates itself, which a Worker can't
do without a deploy. Every other platform found uses a command or a new image. For a site that
lives in a GitHub repo, the standard tool is an update pull request (Dependabot, built into
GitHub). Why it matters: it decides whether the CMS ever holds credentials to GitHub or
Cloudflare. Recommended: the new-site template sets up Dependabot to group the platform's
packages into one pull request a release. The admin screens show the update and its warnings,
and the admin merges the pull request on GitHub to start it. Workers Builds deploys it, and the
first admin visit finishes it (T-181). No CMS credentials, and nothing merges by itself.

**Q4. How a new site is set up, and the template's name (T-163).** Found: Cloudflare's Deploy
button copies a public repo into the owner's GitHub. It makes the D1 database, builds and deploys
with Workers Builds, and asks for secrets on one page. Cloudflare documents running D1 migrations
in its deploy script. Why it matters: it replaces the plan's local installer, which needs a
terminal, and gives every site the same build-and-update path as Somefreq. Recommended: a public
new-site template repo of the platform's with a Deploy button, and the first visit's setup screen
(T-181) doing the themes and starter choices. The repo's name is new vocabulary; I'd suggest
`sitefreq-site` (a site of Sitefreq's, ready to deploy), for you to approve or rename.

**Q5. The session secret on a new site (T-163).** Found: the Deploy button would ask a site owner
to type `SESSION_SECRET`, 32 random bytes. WordPress solves the same problem by generating its
keys and saving them in the database when `wp-config.php` has none (`wp_salt()`). Why it
matters: nobody should have to make up 32 random bytes. Recommended: the same, with the setting
still winning where it's set. It changes signing in's design, so it gets its own review before
code.

**Q6. Who signs in to a new site (T-163, and the plan's provider boundary).** Found: Zitadel
can't be set up hands-free. A Cloud instance is made by hand, the setup tool needs an app made by
hand, dynamic registration is off by default, and the free plan has one administrator. Every
comparable self-hosted platform (WordPress, Ghost, Payload, Strapi, Directus) keeps accounts in
its own database, and Better Auth runs on D1 with passkeys. Why it matters: it decides whether
setup can happen with no steps outside Cloudflare, which you asked for. It also changes an agreed
part of the plan and of `docs/auth.md`. Recommended: a new site's own accounts (Better Auth on
D1, with passkeys) as the default sign-in, with Zitadel kept for sites that bring it, as Somefreq
does. The alternative: Zitadel only, with a guided list of the steps in its console.

**Q7. Who becomes a new site's first admin (T-163).** Found: WordPress, Ghost, Payload and
Strapi let whoever reaches the first page first become the admin, and unfinished WordPress
installs have been taken over that way. Directus and Discourse take an admin email from the
settings; Jenkins asks for a one-time secret. Why it matters: the plan rules out "the first
public visitor". Recommended, if Q6 goes to the site's own accounts: a setup code the owner
chooses on the Deploy button's secrets page and types once on the first visit. With Zitadel, the
plan's "confirmed signed-in human" stays.

**Q8. When migrations run, and the rule that keeps them safe (T-162).** Found: Cloudflare's own
D1 templates run `wrangler d1 migrations apply DB --remote` before `wrangler deploy`. A Worker
rollback leaves D1 as it is, and wrangler rolls back only a failed migration. Why it matters: a
migration that breaks the code still running breaks every page until the deploy lands, and a
rollback can't undo it. Recommended: migrations in the deploy's first step, and a release rule
of expand and contract. A change that would break the running code first adds the new form
beside the old, and a later release removes the old. The token the build uses must be able to
write to D1: to check on a practice account.

**Q9. The patches a site never receives (T-160).** Found: pnpm and npm apply patches and package
extensions only in the project's own root, so a site installed from npm gets neither the Tiptap
nor the Vue Router patch. Nor does it get the `recast` extension its build setup needs. Bundling
them isn't safe: Vue Router and ProseMirror break with two copies. Why it matters: either the
release works with no site settings, or every update has to change files in every site.
Recommended: before T-160, each patch is fixed upstream or moved into the platform's own code
through the library's API (Tiptap's extensions, Vue Router's history option), and
`@babel/parser` becomes a declared dependency. Whether each patch can move is to check.

**Q10. Checks before Somefreq goes live (T-161).** Found: Workers Builds deploys nothing when the
build command fails, and every site set up by the Deploy button builds this way. Why it matters:
T-161 wants checks before anything goes live, and Somefreq should be a site like any other.
Recommended: Somefreq's build command runs its type check and tests before the build, and the
browser checks stay with the platform's repo. The alternative is a GitHub Actions workflow that
checks and then deploys. It's a stronger gate, but it puts Somefreq on a deploy path no other
site has.

**Q11. How the update screen gets the new release's build (T-162).** Found: jsDelivr serves each
npm version's files at a fixed address, permanently. Previews and version URLs can't sign in and
run against live data. Why it matters: T-206's "before any update, the admin sees the warnings"
needs the new release's code in the admin's browser before it's deployed. Recommended: the
screen loads the new release's builder from its exact-version jsDelivr address. If that can't be
reached, the screen says the warnings couldn't be worked out.

**Q12. Where the spec's pages live once the design system moves (T-164).** Found: the platform's
/docs shows the spec's pages from this repo's `docs/`, and 9 of the glossary's 77 terms are the
platform's. Why it matters: after the move the platform can't read the spec repo's files, only
its package. Recommended: the spec's Markdown pages and glossary ship in the design system's npm
package. The platform's glossary keeps its 9 terms and links to the spec's for the rest, as
WHATWG's Infra is shared between specs.
