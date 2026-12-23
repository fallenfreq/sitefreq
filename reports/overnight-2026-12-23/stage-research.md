# The platform split's later stages: what each needs settled

Research for T-160 to T-164, the placeholder tickets for the split's later stages, done overnight
on 2026-12-23 against `main` at `98591a59`. Each stage gets a section: the questions it needs
settled before it can be cut into tickets, what comparable platforms and the official docs say,
what would be Sitefreq's own, and one recommendation per question. Then the places where the
tickets disagree, the checker's findings and what I did with each, and the questions for the
owner, one per item.

The web facts were read from the live pages on 2026-12-23: by four research agents (Cloudflare;
packaging and updates; signing in; theme stores and the design system), and a few by me. A
separate agent then checked every claim against its source, and its corrections are in this
version. Each claim carries its source. Where a source is a forum post, a news report or a
project's code rather than its docs, it says so. Nothing here was tried against a real account;
what needs one is marked "to check on a practice account".

## What has moved under the plan since it was written

The plan's text in T-160 to T-163 was written against the code of 13 October. Five agreed changes
since then reach into every later stage:

1. **A site is a Worker, not a Pages project** (T-166, live since 2026-12-14). The plan's Pages
   project, Pages Functions, one wrapper file per address, Pages Direct Upload and "No Workers
   migration is planned" (T-159) are superseded. Cloudflare now says "For new static sites and
   full-stack applications, start with Cloudflare Workers"
   ([Pages overview](https://developers.cloudflare.com/pages/)), and its Pages Direct Upload page
   points new projects to "Workers Static Assets … or Direct Upload for Workers"
   ([Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)).
2. **A theme has one ID and semver releases** (T-204, agreed 2026-12-19), replacing the plan's "a
   revised theme gets a new ID" and its deferred family ID.
3. **The platform's theme releases are installed by the first admin visit after a deploy**
   (T-181), not by an install or update step; the checks run in the admin's browser or a
   command, never on the server (T-180).
4. **The admin screens are the main way to update, as in WordPress** (owner, 2026-12-20, in
   T-162 and T-206), where the plan deferred "an in-CMS updater".
5. **The platform's migrations started fresh**, and a site's are gathered with the platform's
   into one folder (T-166).

## T-160: a release others can install

### Where a release is published

**Found.** Every comparable JavaScript platform publishes to the public npm registry: Payload
(`@payloadcms/*`), Strapi (`@strapi/*`), Ghost (`ghost`, `ghost-cli`), Directus, Keystone, Astro
and Nuxt (registry data; their install pages:
[Payload](https://payloadcms.com/docs/getting-started/installation),
[Strapi](https://docs.strapi.io/cms/installation/cli), [Ghost-CLI](https://docs.ghost.org/ghost-cli),
[Astro](https://docs.astro.build/en/install-and-setup/)).

npm's trusted publishing publishes from GitHub Actions over OIDC, "eliminating the need for
long-lived npm tokens". It runs on cloud-hosted runners only, needs npm 11.5.1 or later, and adds
provenance by itself for a public package from a public repo
([trusted publishers](https://docs.npmjs.com/trusted-publishers)); pnpm does the same
([pnpm publish](https://pnpm.io/cli/publish)).

A version number is never usable twice: "Once `package@version` has been used, you can never use
it again" ([unpublish policy](https://docs.npmjs.com/policies/unpublish)).

**Recommendation.** The public npm registry under the `@sitefreq` scope, published by a GitHub
Actions workflow with trusted publishing. It's the convention for this exact problem, and T-163
needs it: Cloudflare's Deploy button takes only a site repo "fully isolated … including any
dependencies", so a new site must get the platform from a registry. **Depends on Q1 (licence and
visibility).**

### Before the first publish

**Found.**

- **The package has to exist first.** A trusted publisher can only be set up for a package that
  "must already exist on the npm registry", so the first publish of each package is by hand with
  a token, or through npm's staged publishing for new packages (the checker's reading of npm's
  `trust` docs and [a 2026-10-02 changelog](https://github.blog/changelog/2026-10-02-npm-staged-publishing-now-supports-creating-new-packages),
  not read in full).
- **A deadline.** A new trusted publisher must publish within 2 days, and a package can have up
  to 10 ([trusted publishers](https://docs.npmjs.com/trusted-publishers)).
- **The scope.** The registry has no `@sitefreq/*` packages yet, so the npm organisation
  `@sitefreq` has to be claimed. That's an owner action on an npm account.
- **Every package is private today.** Every one of the seven package files says
  `"private": true`, so which packages are public needs an answer per package. My answer:
  `client`, `api`, `shared` and `design-system` are public, as a site installs them;
  `eslint-config` too, as a site's lint builds on it (`docs/sites.md`, "A site's package").
  `somefreq` and `test-site` stay private.
- **Files left out.** `api/package.json`'s `files` (`dist`, `generated`, `src`) leave out what
  its own `bin` entries run (`scripts/`), its `migrations/`, and `themes/` (Root, Dark and the
  published schema). T-160 already notes the first two.

**Recommendation.** These are T-160's first tickets. Claiming the npm organisation is for the
owner; it is listed as an owner action in Q1.

### How many packages, and how they're versioned

**Found.** Payload and Strapi keep every package on one version:

- **Payload:** all `@payloadcms/*` at 3.97.0. `@payloadcms/next` peer-depends on the exact
  `payload` version (registry data).
- **Strapi:** all at 5.67.0, released by Nx release, whose default for a group is "fixed": "All
  projects in the group share the same version number"
  ([Nx release groups](https://nx.dev/docs/guides/nx-release/release-groups)).

Directus, Keystone and Astro version each package on its own. On `pnpm publish`, `workspace:*`
becomes the exact version and `workspace:^` becomes `^` it ([pnpm workspaces](https://pnpm.io/workspaces)).

Sitefreq already releases this way. `pnpm release` writes one version into the root and every
`@sitefreq/` package but the design system, which carries the spec's own
(`api/scripts/release.ts`).

**Recommendation.** Keep the packages and `pnpm release` as they are, and add only the
publishing. `workspace:*` becomes an exact pin on publish, which gives the plan's "one
coordinated, exactly pinned platform release" with no extra tool.

### The patches and package settings a site never receives

**Found.** pnpm reads `patchedDependencies` and `packageExtensions` only from the project's own
`pnpm-workspace.yaml` ([pnpm package.json](https://pnpm.io/package_json),
[pnpm settings](https://pnpm.io/settings/dependency-resolution)). npm's patching RFC says it
outright, and says pnpm v10 works the same way: "patchedDependencies is honoured only in the root
package.json of a project", and consumers of a published package "never apply its patches"
([npm RFC 0053](https://github.com/npm/rfcs/blob/main/implemented/0053-native-dependency-patching.md)).
pnpm's own docs say only "top-level manifest".

So a site installed from npm gets neither the `@tiptap/core` patch nor the `vue-router` patch. It
also misses the `recast` extension, which its build setup needs: `client/build/sitefreq.ts`
imports `client/plugins/piniaHMR.ts`, which imports `recast`, and the plugin has no
`apply: 'serve'`, so it runs in production builds too.

Bundling the patched copies doesn't work:

- Vue Router must be one copy shared with the site: "They both need to use the same Vue Router,
  otherwise the symbols used by `provide`/`inject` won't match" (a contributor in
  [vuejs/router#2226](https://github.com/vuejs/router/issues/2226); an issue comment, not a doc).
- Tiptap's packages peer-depend on exact versions of each other, and two ProseMirror copies
  break the editor (ProseMirror's author on
  [the ProseMirror forum](https://discuss.prosemirror.net/t/rangeerror-adding-different-instances-of-a-keyed-plugin-plugin/4242);
  a forum answer).
- An npm alias "works only on your project and does not rename packages in transitive
  dependencies" ([npm install](https://docs.npmjs.com/cli/v11/commands/npm-install)).

**Recommendation.** A release that needs no settings in the site. Before T-160 is cut, each patch
is either fixed upstream (the owner's rule: upgrade a library before working around it) or moved
into the platform's own code through the library's own API: Tiptap extensions can supply
commands, and `createRouter` takes any history object. Whether each patch's behaviour can be had
that way is to check per patch; I didn't try it.

For `recast`, two ways to check:

- **The plugin hands recast its parser.** The plugin imports `@babel/parser` itself and passes it
  through recast's `parser` option; it already passes `parser: typescriptParser`.
- **The site's build drops the plugin.** It serves only hot reload of the platform's own stores,
  so the build setup shipped to sites can leave it out.

Simply declaring `@babel/parser` in the client would work only through hoisting, so I don't
recommend it. **Q3, for the owner.**

The alternative, a template that carries the patches in its own settings, would need every update
to change files in every site, which an update pull request can't do (T-162). I don't recommend
it.

### Peer dependencies and the build setup in JavaScript

**Found.** The convention:

- Vue libraries peer-depend on Vue: pinia `vue ^3.5.11`, @tanstack/vue-query
  `vue ^2.6.0 || ^3.3.0`.
- Vite plugins peer-depend on Vite: @vitejs/plugin-vue `vite ^5–^8` (registry data).
- npm 7 and later install peers by default
  ([package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)), and pnpm's
  `autoInstallPeers` defaults to true.
- Node "refuses to handle TypeScript files inside folders under a `node_modules` path", and "The
  limitation to private packages should never be lifted" ([Node TypeScript](https://nodejs.org/api/typescript.html)).

**Recommendation.** As T-160 already says: `vue`, `vue-router`, `pinia`, `@tanstack/vue-query`
and `vite` as peers, and every published file as JavaScript with its types. Nothing to decide.

### Checking a package before it's published

**Found.** There are standard tools for the plan's "complete archives, strict public types and
declared dependencies":

- **[publint](https://publint.dev/docs/)**, "a linter that checks npm packages to ensure the
  widest compatibility across environments".
- **[@arethetypeswrong/cli](https://github.com/arethetypeswrong/arethetypeswrong.github.io)**,
  "Tool for analyzing TypeScript types of npm packages".

**Recommendation.** Both run on the packed archives in the platform's checks. Sitefreq's own part
is the plan's acceptance check: a site installed from the archives outside the workspace (T-161).

### What T-160 includes of the theme store

**Found.** T-160's text says nothing of a store, and T-159 defers "Theme-store
website/integration". Three agreed tickets still hand T-160 parts of one:

- **T-204:** "Until the store exists (T-160), Root and Dark name Sitefreq", and accounts "are
  built with the store".
- **T-179:** the schema's "public address" waits on T-160, and "The check that refuses a changed
  released theme comes with T-160".
- **T-180:** "the store, T-160".

How stores do the same jobs:

- **Publisher identity.** VS Code's publisher ID "cannot be changed once created", with a
  verified badge for proving domain ownership
  ([publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension));
  npm gives a scope per user or organisation ([scopes](https://docs.npmjs.com/about-scopes)).
- **Version numbers never reused.** npm: never. VS Code: a deleted version number can't be
  reused.
- **Updates arrive off.** Shopify's manual update path: "The updated theme is installed as an
  unpublished theme in their theme library. The parent theme is not modified"
  ([Shopify theme updates](https://shopify.dev/docs/storefronts/themes/store/success/updates)).
  That is T-204's design. Shopify also auto-updates a published theme whose files the merchant
  hasn't changed; T-204 chose never to switch by itself.
- **Checks at upload.** Ghost: a theme "is automatically checked with GScan" on upload, and "any
  fatal errors will prevent the theme from being used" ([GScan](https://docs.ghost.org/themes/gscan)).
  WordPress.org themes "have to pass the Theme Check plugin without errors"
  ([Theme Check](https://make.wordpress.org/themes/handbook/review/theme-check-plugin/)). Both
  are T-180's install checks.

For the schema's address:

- **`$id`.** JSON Schema recommends an absolute URI in `$id`, though identifiers "are not
  necessarily network-addressable"
  ([structuring](https://json-schema.org/understanding-json-schema/structuring)).
- **`$schema`.** VS Code links a file to its schema by `$schema`
  ([VS Code JSON](https://code.visualstudio.com/docs/languages/json)).
- **jsDelivr.** It caches exact versions for good and keeps serving one after it's removed from
  npm ([jsDelivr](https://github.com/jsdelivr/jsdelivr)).
- **unpkg.** It calls exact versions "permanent" ([unpkg](https://unpkg.com/)).

**Recommendation.** The store stays a later epic, as T-159 has it. T-160 takes only three pieces:

1. Root and Dark name Sitefreq as their author.
2. T-204's version check, already planned in T-180's Part 3.
3. The schema at its exact-version jsDelivr address, for example
   `https://cdn.jsdelivr.net/npm/@sitefreq/api@2.1.0/themes/theme.schema.json`. A theme file
   then names the schema of the release it was made on, which fits T-206's `engines`, and no
   Sitefreq service has to run.

**This is Q2, for the owner.**

### Older text in T-160 that no longer holds

- **The Pages wrappers and handlers.** The per-address wrappers
  (`functions/trpc/[[trpc]].ts`) and "Pages handlers import `../../dist`" went with T-166's one
  server entry. `api/functions_src` and `api/client_dist` no longer exist.
- **The icon font.** It now sits beside its CSS, named by a relative
  `url(./MaterialSymbolsRounded.woff2)` (`client/src/assets/material-symbols.css`, line 9), so
  Vite resolves it. The plan's gap about it is closed, as T-160 guessed.

## T-161: Somefreq as an outside site

### How Somefreq leaves with its history

**Found.** git's docs advise against filter-branch: "Please use an alternative history filtering
tool such as git filter-repo" ([git-filter-branch](https://git-scm.com/docs/git-filter-branch)).
filter-repo's `--subdirectory-filter` is "Equivalent to using `--path <directory>/ --path-rename
<directory>/:`", a rename "does not select paths", `--path` doesn't follow renames, and every
commit ID changes
([git-filter-repo](https://github.com/newren/git-filter-repo/blob/main/Documentation/git-filter-repo.txt)).

**Recommendation.** filter-repo on a fresh clone with `--paths-from-file`: Somefreq's own files
by their exact old paths, plus a `--path-rename` for each old location, as Somefreq's files moved
out of `client/` and `api/` in T-157 and T-166. Naming those whole folders would carry the
platform's history with it. The older history also stays in this repo, so how far back to go is
the owner's taste, not a risk.

### How Somefreq gets the platform

**Found.** As above: a site repo must be "fully isolated … including any dependencies"
([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)). A version
number once published is spent, even if it's found faulty.

**Recommendation.** Somefreq depends on the published `@sitefreq/*` versions, pinned exactly, as
every site will. That is the plan's "install exact archives … with no source aliases, workspace
links or checkout access" done the way a real site does it. A release is tried on Somefreq first
as a semver pre-release (`2.1.0-rc.1`), so a fault costs a pre-release number, not the real one.
Whether Dependabot offers a pre-release to other sites isn't documented, and a pinned site isn't
offered one unless asked, I believe; to check. Somefreq can only leave once T-160 has published,
which is the order the stages already have.

### Checks before anything goes live

**Found.** Today a push to `main` deploys without waiting for checks (`docs/hosting.md`, "The
Worker"). Workers Builds runs the site's own build command, "using the package manager of your
choice" ([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
No Cloudflare page found says in words that a failed build deploys nothing, though the deploy
command runs after the build; to check on a practice account. The free plan has 3,000 build
minutes a month ([limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)).

**Recommendation.** Somefreq's build command runs its type check and tests before the build, on
Workers Builds, the path every site set up by the Deploy button will be on. The browser checks
stay in the platform's repo against its test site (T-158). The alternative is a GitHub Actions
workflow that runs the checks and then deploys. It's a stronger gate, but it puts Somefreq on a
deploy path no other site has. **Q4, for the owner.**

### The plan's independent-site check

**Recommendation.** Two sites make it, with no third test site:

- **Somefreq**, with its own branding and components.
- **A copy of the new-site template** (T-163), which has empty settings, installed from the
  packed archives in the platform's checks.

### The tickets' move

T-161 says "The tickets move to the repo their code is in at the same time", and
`tickets/README.md` already plans their move to GitHub Issues, each in its code's repo, with an
epic's sub-issues allowed in other repos. Not researched here: whether the move to Issues comes
first, which would make T-161's part a choice of repo per issue, and what happens to `pnpm
tickets`, the `T-` numbers and their cross-references. It needs settling before T-161 is cut.
Listed in the checker's findings, not as a question, as the README's plan already decides the
direction.

## T-162: updating a site

### What an update is, for someone who doesn't write code

**Found.** WordPress updates itself. Minor releases install automatically ("Automatic background
updates were introduced in WordPress 3.7"), and since 5.6 new installs get major ones too
([upgrading](https://developer.wordpress.org/advanced-administration/upgrade/upgrading/)). When
the stored `db_version` is behind, the next admin visit is sent to "Database Update Required";
none of the front-end files read it (from WordPress's code, `wp-admin/admin.php` and
`wp-admin/upgrade.php`).

The others use a command or an image, which needs someone at a terminal or a server:

- **Ghost:** `ghost update`, which for a major outputs "a report with any theme incompatibility
  errors" ([update](https://docs.ghost.org/update-major-version)).
- **Strapi:** `npx @strapi/upgrade` ([upgrade tool](https://docs.strapi.io/cms/upgrade-tool)).
- **Directus:** a new Docker image ([upgrading](https://directus.com/docs/self-hosting/upgrading)).

A Sitefreq site's code is built from a repo, and nothing on Cloudflare changes a Worker's code
without a deploy. For a site in a GitHub repo, the standard tool is an update pull request.
Dependabot is built into GitHub, supports pnpm v7 to v12
([supported ecosystems](https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories)),
and with `groups`, "All updates for dependencies that match a rule are combined in a single pull
request" ([dependabot.yml](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file)).
Renovate does the same and can merge by itself ([Renovate](https://docs.renovatebot.com/configuration-options/)).
Payload's and Cloudflare's templates ship neither (the packaging agent searched both repos'
files), so setting one up is Sitefreq's own.

The site's browser can see a new release with no credentials: registry.npmjs.org and
cdn.jsdelivr.net both answer `access-control-allow-origin: *` (checked by the checker).

**Recommendation.**

1. **The update pull request.** The new-site template carries a Dependabot setting that puts
   every `@sitefreq/*` package in one group, pinned exactly, so each release is one pull request
   in the site's repo.
2. **The admin screens.** They read npm for a newer release and show it, with T-206's warnings
   (next question). The admin starts the update by merging the pull request on GitHub, where they
   already have an account, as the Deploy button made the repo there.
3. **The deploy.** Workers Builds deploys the merge, running the migrations first (below).
4. **The first admin visit after the deploy.** It installs the new theme releases and rebuilds
   the stylesheet (T-181, T-201), already agreed.

The CMS holds no GitHub or Cloudflare credentials, and nothing merges by itself.

**The limit, said plainly.** A merge on GitHub doesn't pass through the admin screen, so someone
who merges without opening it skips T-206's "choice to stop". That is T-206's own accepted case
for a site deployed from a push ("can't be stopped, so it's told on the first admin visit"), but
it makes the screen advisory. To link to the pull request, the site would also need to know its
repo's address, which nothing gives it today. A setting at setup would, or the screen says where
to look instead. The alternatives, an "Update" button that commits through GitHub's API (a
GitHub token in every site, which the plan rules out) or the warnings as a check on the pull
request (it would need the live themes and a token in the build), are both heavier. **Q5, for
the owner.**

### What an update can't change: the template's own files

**Found.** The Deploy button "clones your source repository into the user's GitHub/GitLab
account" ([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)):
a one-off copy. Dependabot only moves package versions. So a site's deploy script, migration
command, `wrangler.toml` (compatibility date, bindings), Dependabot setting and list of secrets
stay as they were on the day it was set up.

**Recommendation.** A thin template. Every step it runs is a command the platform's package ships,
as `sitefreq-migrations` already is, so the steps change with the package. A release that needs a
change only the site's files can hold, such as a new binding or secret, is a major whose notes
give the steps. That's a cost: the owner of such a site has to make an edit, until an update path
exists for it. **Q6, for the owner.**

### How the update screen gets the new release's build

**Found.** T-162 leaves this open. Each of the three ways has a catch:

- **jsDelivr.** It serves any npm version's files at a fixed address, keeps them "from our
  permanent storage" after an unpublish, and calls tags and `latest` "not recommended for
  production usage" ([jsDelivr](https://github.com/jsdelivr/jsdelivr)).
- **Version URLs.** They run "against your production resources" and "are publicly available"
  ([Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)).
- **Previews.** They "do not inherit production settings" and bind their own, preview-safe
  resources ([Previews](https://developers.cloudflare.com/workers/previews/configuration/)), so
  they don't see the live themes.

None of the deployed versions can sign in, as a preview's address isn't registered with the
sign-in provider (`docs/auth.md`, "Settings").

Code loaded from a CDN into the site's own pages runs with the admin's signed-in session, and the
running release can't know the hash of a file from a later release. npm's registry does publish
each version's integrity hash. The site sends no Content-Security-Policy today, so nothing
restricts what a page may load (the checker searched the code).

**Recommendation.** The admin screen loads the new release's builder from its exact-version
address and runs it apart from the page's session: in a Web Worker or a sandboxed frame with no
access to the site's cookies, given only the themes' data. The builder is also checked against
the registry's integrity data where it can be. If it can't be fetched, the screen says the
warnings couldn't be worked out. Which isolation and check, exactly, is for the screen's design
review. **Q7, for the owner.**

### What preview builds do on a site

**Found.** "Preview builds run for branches that are not your production branch"
([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)),
so every Dependabot branch starts a build. If the preview command is `wrangler versions upload`,
the new code runs at a public address against the live database, before its migrations.

**Recommendation.** The template settles it: preview builds off, or Previews with a database of
their own (the `previews` block). Which the Deploy button lets a template set is to check on a
practice account. Part of Q6's template.

### When the migrations run

**Found.** Cloudflare's own D1 templates run migrations before deploying: `d1-template` has
`"predeploy": "wrangler d1 migrations apply DB --remote"`
([cloudflare/templates](https://github.com/cloudflare/templates)). The Deploy button's page
says: "If you would like to run migrations as part of your setup, you can specify this in your
`package.json` by running your migrations as part of your `deploy` script"
([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)).

Payload's production advice is the same: run migrations "before you build Payload for
production", through a script running `payload migrate` before `build`, with `prodMigrations` at
startup as the alternative that "may slow down serverless cold starts"
([Payload migrations](https://payloadcms.com/docs/database/migrations)). Ghost migrates on boot
(its `database-state-manager.js` calls knex-migrator,
[source](https://raw.githubusercontent.com/TryGhost/Ghost/main/ghost/core/server/data/db/database-state-manager.js)),
and Directus's image runs `directus bootstrap` before starting
([source](https://raw.githubusercontent.com/directus/directus/main/docker-entrypoint.cjs)).

But the token Workers Builds makes by itself lists no D1 permission. Its permissions are Account
Settings, Workers Scripts, Workers KV, Workers R2, Workers Routes, User Details and Memberships,
and "Currently, only user tokens are supported" for one of the owner's own
([Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).
That bears out T-203. Which token the Deploy button's builds get isn't documented, though
Cloudflare's `d1-template` has both a Deploy button and that `predeploy` line, which suggests,
without proving, that it can write to D1.

When it fails, wrangler rolls back only the failed migration
([D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/)). A Worker
rollback leaves D1 as it is ("Resources connected to your Worker will not be changed"), and the
same page says you can't roll back if bound resources "have been deleted or modified between"
([rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)).
Whether a migration counts as "modified" is to check. Time Travel restores to any minute in the
last 7 days on the free plan, overwriting the database
([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)).

Cloudflare documents no way to run D1 migrations from inside a Worker. Libraries do it
themselves: Better Auth runs its own from a route
([Better Auth database](https://better-auth.com/docs/concepts/database.md)).

**Recommendation.** Cloudflare's convention, which Payload's production advice agrees with: the
deploy runs the platform's migrate command (gathering, then `wrangler d1 migrations apply DB
--remote`) before `wrangler deploy`. A release rule of expand and contract keeps it safe: a
change that would break the running code first adds the new form beside the old, and a later
release removes the old ("a pattern to implement backward-incompatible changes to an interface
in a safe manner", [ParallelChange](https://martinfowler.com/bliki/ParallelChange.html)). The
code still running then never breaks before its deploy, and a code rollback finds a database it
can read.

**Open:** whether the Deploy button's build token can write to D1, and whether a rollback after
a migration is allowed. Both are to check on a practice account. If the token can't, the setup
gives the build a user token with D1 permission; migrating on the first admin visit, as WordPress
does, is the fallback. **Q8, for the owner.**

### Older text in T-162 that no longer holds

- **Theme releases.** "A new version of a theme arrives with a new ID and the same class" is
  T-177's model; T-204 replaces it with one ID and versions, and T-204's "What it changes"
  doesn't name T-162.
- **Theme installs.** Plan step 3, "imports newly bundled themes as instructed by that release",
  gives way to T-181's first admin visit, as T-162's own T-206 paragraph says.
- **Updating by hand.** The ticket's name, "updating a site by hand", and the plan's "The CMS
  does not need … an in-app updater" meet the owner's 2026-12-20 "the main way will be the admin
  screens".
- **Update and migration as one.** "Package update and database migration are separate actions"
  meets migrations in the deploy (above).
- **The migrations' setting.** "`api/wrangler.toml` records `migrations/*/migration.sql`" is now
  `somefreq/wrangler.toml`'s `migrations_pattern = "gathered/**/migration.sql"` (T-166).

## T-163: setting up a new site

### How a site owner who doesn't write code starts one

**Found.** Cloudflare's Deploy button is its documented way to put a Worker app into someone
else's account
([Deploy buttons](https://developers.cloudflare.com/workers/platform/deploy-buttons/)):

- **It copies the repo.** "Cloudflare clones your source repository into the user's GitHub/GitLab
  account".
- **It asks once.** Owners set the "repository name, Worker name, and required resource names in
  a single setup page".
- **It builds and provisions.** It builds with Workers Builds and provisions D1 automatically.
- **It asks for secrets.** "Worker secrets can be defined in a `.dev.vars.example` or
  `.env.example` file", and a `cloudflare.bindings` field in `package.json` describes each one.
  Both work for Wrangler repos only: in a `cf` repo, "Files such as `.dev.vars.example` … do not
  prompt users for secrets".

Its limits: Workers only; GitHub or GitLab only; "Repositories must be public"; "Cloudflare does
not fully support monorepos".

The plan's own answer, a local installer, runs in a terminal, which T-163 itself notes fails the
README's "Who it's for".

Cloudflare's self-managed OAuth, launched on 2026-06-03
([changelog](https://developers.cloudflare.com/changelog/post/2026-06-03-public-oauth-clients/)),
would let a page Sitefreq hosts act in a user's account. Its consent screen has "Account
selection" ([authorizing an application](https://developers.cloudflare.com/fundamentals/oauth/authorizing-an-application/)).
Sitefreq would then run a service holding tokens to its users' accounts, which the plan defers.

**Recommendation.** The Deploy button, on a public new-site template repo of the platform's. It
stays a Wrangler repo, as the secrets page needs one.

Cloudflare does the copy, the database, the build, the deploy and the secrets page. Sitefreq
makes:

- **The template:** empty settings, the Dependabot setting, the platform's commands in its deploy
  script, and what preview builds do.
- **The first visit's setup screen:** T-181, in the admin's browser.
- **Its secret handling** (next question).

The plan's local installer and its remote-binding transport (`getPlatformProxy`, whose
`remoteBindings` now defaults to true, [Wrangler API](https://developers.cloudflare.com/workers/wrangler/api/))
are then not needed for setup. The template repo's name is new vocabulary. **Q9, for the owner.**

### The session secret, which nobody should have to make up

**Found.** The Deploy button would ask the owner to type `SESSION_SECRET`, 32 random bytes
(`docs/auth.md`, "Settings").

WordPress meets the same problem by generating its keys and saving them in the database when
`wp-config.php` has none. `wp_salt()` reads `get_site_option`, else calls
`wp_generate_password( 64, true, true )` and `update_site_option`
([wp_salt](https://developer.wordpress.org/reference/functions/wp_salt/)). In Sitefreq that would
undo a guarantee. The secret seals the provider's tokens kept in the `sessions` table
(`docs/auth.md`, "Tokens at rest"), so a copy of the database is useless without it. A key kept
in the same database would make every export or backup carry its own key.

**Recommendation.** The deploy makes the secret once, when it isn't set, with `wrangler secret
put`, as a platform command in the template's deploy script. It is never logged, and later deploys
leave it alone. Whether the build's token may set secrets (it has "Workers Scripts (edit)") is to
check on a practice account. If Q10 picks the site's own accounts, their library's secret is made
the same way. **Q10's setup depends on it; this is Q11, for the owner.**

### Signing in: what can't be automated

**Found.** T-159 accepts "Basic provider signup is acceptable; automate subsequent setup", so
making a Zitadel account and instance by hand is within the plan. What follows can't be automated
either:

- **The setup tool needs an app made by hand.** Device sign-in starts by making a Native app and
  copying its client ID
  ([device authorization](https://zitadel.com/docs/guides/integrate/login/oidc/device-authorization)).
- **Registration by API is off.** "Dynamic client registration is disabled by default", and only
  an instance owner can turn it on
  ([dynamic registration](https://zitadel.com/docs/guides/integrate/dynamic-client-registration)).
- **Tokens are made by hand.** Personal access tokens are "for service accounts only", made in
  the console ([PAT](https://zitadel.com/docs/guides/integrate/service-accounts/personal-access-token)).
- **Instances are made in the portal.** On Zitadel Cloud ("Click Create Instance on your
  dashboard", [quickstart](https://zitadel.com/docs/guides/start/quickstart)), and its System API
  is "currently only available for ZITADEL Self-Hosted deployments"
  ([System API](https://zitadel.com/docs/guides/integrate/zitadel-apis/access-zitadel-system-api)).
- **The free plan's limits.** It lists 100 daily active users and "Administrators 1"
  ([pricing detail](https://zitadel.com/pricing/detail)). The second likely counts console
  managers, not a site's admins, so it's no hurdle for one owner.

The site's address must also be known before its sign-in app is registered and `APP_ORIGINS` is
set, and on the Deploy button the address exists only once the Worker does.

Every comparable self-hosted platform keeps accounts in its own database: WordPress, Ghost,
Payload ("By default, Payload provides an auth-enabled `User` Collection",
[Payload auth](https://payloadcms.com/docs/authentication/overview)), Strapi and Directus. Better
Auth runs on D1 with the binding passed straight in (`database: env.DB`)
([database](https://better-auth.com/docs/concepts/database.md)), and has a passkey plugin, where
sign-up without a session needs `registration.requireSession: false`
([passkey](https://better-auth.com/docs/plugins/passkey)). Lucia "was deprecated in March 2025"
([lucia-auth.com](https://lucia-auth.com/)).

Cloudflare Access is a third way: a hostname-based application can make "only part of your
Worker private" ([Workers and Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)).
It doesn't fit Sitefreq. An admin's calls and a visitor's share one address (`/trpc`,
`docs/hosting.md`, "The Worker"), and anyone else who edits the site would need an Access
identity.

**Recommendation.** A new site's own accounts, stored in its database (Better Auth on D1, with
passkeys), as the default sign-in. It's how every comparable platform does it, and the only way
found to set up with no steps outside Cloudflare. Zitadel stays supported for a site that brings
it, as Somefreq does.

Its costs, to settle with it:

- **Its tables.** They join the gathered migrations (T-166), and its own migrations from a route
  don't.
- **Recovery and invitations.** Recovering an account, and inviting editors, with passkeys only
  needs mail. Cloudflare's own mail sending is on the paid plan
  ([changelog](https://developers.cloudflare.com/changelog/post/2026-04-16-email-sending-public-beta/)),
  so it's an outside step or an accepted limit.
- **Passwords.** Their hashing, if ever offered, against the free plan's 10 ms of CPU a request.
- **The design.** It changes an agreed boundary ("Zitadel for identity") and much of
  `docs/auth.md`.

The alternative: Zitadel only, with a guided list of the console steps after signup: the
setup's app, then the role and the admin's grant. **Q10, for the owner.**

### Who becomes the first admin

**Found.** Platforms do one of three things:

- **The first visitor.** WordPress, Ghost, Payload, Strapi and Home Assistant leave the
  first-user form open. Unfinished WordPress installs have been taken over: "an attacker can swoop
  in and finish the user's installation for them"
  ([Threatpost, 2017](https://threatpost.com/attackers-using-automated-scans-to-takeover-wordpress-installs/126815/);
  a news report).
- **An admin email in the settings.** Directus (`ADMIN_EMAIL`,
  [config](https://directus.com/docs/configuration/general)), Discourse and Grafana.
- **A one-time secret.** Jenkins asks for one "before you can access Jenkins's main UI"
  ([Jenkins](https://www.jenkins.io/doc/book/installing/linux/)).

The plan rules out "the first public visitor".

**Recommendation.** If Q10 goes to the site's own accounts: a setup code. The owner chooses it on
the Deploy button's secrets page, where it's described as "a password you'll type once on your
new site", and types it on the first visit before anyone becomes admin. With Zitadel, the plan's
"confirmed signed-in human" stands. **Q12, for the owner.**

### Older text in T-163 that no longer holds

The ticket opens by noting T-181, but its plan text keeps the earlier design:

- **Pages.** It calls the Pages API (`POST /accounts/{account_id}/pages/projects`, Direct Upload,
  `wrangler pages deploy`).
- **Theme installs.** Its installer imports themes and writes the starter choices from Node,
  where T-181 and T-180 have the first admin visit do it in the browser.
- **The owner guide's updates.** "Manual platform updates" tells the owner to change versions and
  import themes by hand.
- **The Deploy button.** It says "The Workers-only Deploy button does not itself configure
  Zitadel", which is still true; that part belongs to Q10.

## T-164: the design system on its own

### What moves, and what stays

**Found** (counted on `main`):

- **The glossary.** `design-system/glossary.ts` holds 77 terms: 50 of kind `spec`, 18 `css`, 6
  `editor` and 3 `root-theme`. The last 9 are the platform's, as T-164 says.
- **The platform's pages.** `docs/design-system/` holds the root theme's pages and the
  maintainers' pages.
- **/docs.** The platform's /docs shows the spec's pages from this repo's `docs/` folder
  (`client/src/utils/docs.ts`).

Specs that share terms keep one definition and link to it. WHATWG's Infra "aims to define the
fundamental concepts upon which standards are built" ([Infra](https://infra.spec.whatwg.org/));
W3C's webref gathers each spec's definitions for cross-linking
([webref](https://github.com/w3c/webref)).

**Recommendation.**

- **What moves:** the spec, its validator, its data and its 68 spec and CSS terms. The 9 platform
  terms, the root theme's pages and the maintainers' pages stay.
- **The glossary:** the platform's keeps its 9 and links to the spec's for the rest, as T-164
  already intends.
- **The spec's pages:** its Markdown pages ship in the design system's npm package, so the
  platform's /docs shows exactly the spec version it runs, through the package's exports.
- **The docs' rules:** those for spec pages (the kinds table, the page checks, the glossary lint)
  go with the spec, and the platform's rulebook cites them.

**Q13, for the owner.**

### Moving it with its history

**Recommendation.** filter-repo as for Somefreq: exact old paths from a file plus
`--path-rename`s, as the files moved in T-151. The package keeps its name,
`@sitefreq/design-system`, and its versions: npm names a package by name and version alone
([package.json](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)). The platform
depends on it by exact version. The npm trusted-publisher connection is deleted and made again
for the new repo, as "Existing trusted publisher connections cannot be changed" and
`repository.url` "must exactly match"
([trusted publishers](https://docs.npmjs.com/trusted-publishers)).

### Who decides the spec's version after the move

**Found.** `pnpm release` does more than write the design system's version. It works out the
spec's version, major or minor, from what themes can use and css-tree's rules, and writes
`design-system/version.ts` (`api/scripts/release.ts`, lines 1–9). T-206 makes a rise of that
number a major of both the platform and the spec.

**Recommendation.** The part that works out the spec's version moves with the design system as
its own release command. The platform's release takes the spec's change as an input: a spec major
is a platform major. The release record ("what themes can use") splits along the same line. To
cut with T-164; no question now.

### How a spec is versioned and licensed

**Found.**

- **Levels.** CSS levels each module, each "a superset of any lower level"
  ([CSS snapshot](https://www.w3.org/TR/css-2024/)).
- **Dates.** The Design Tokens format versions by date (2025.10, its first stable version,
  [DTCG report](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/)).
- **Licences for text.** Specs and docs commonly use CC BY 4.0 for their text: WHATWG, and
  Google's developer docs, which pair it with Apache 2.0 for code
  ([Google site policies](https://developers.google.com/site-policies)).
- **Licences for code.** Open Props, Pico and Web Awesome are MIT; Material is Apache 2.0. Their
  READMEs say so.
- **Closed docs.** Tailwind's docs are "not licensed under an open-source license"
  ([tailwindcss.com](https://github.com/tailwindlabs/tailwindcss.com)).

**Recommendation.** Keep the design system's semver, which fits npm and T-206. Its licence is
part of Q1. A Design Tokens export of its tokens, which Style Dictionary 4 reads
([Style Dictionary](https://styledictionary.com/info/dtcg/)), would help others adopt it. That's
a new idea, parked here.

## Where the tickets disagree

| Where | What it says | What disagrees |
| --- | --- | --- |
| T-159's outcome; T-160, T-161 (line 17), T-163 | Pages, Pages Functions, Direct Upload, "No Workers migration is planned"; "the Cloudflare Pages project" | T-166: one Worker, live since 2026-12-14; Cloudflare's docs point new projects to Workers |
| T-162, opening; T-159's theme table | A new theme release has a new ID; "import new IDs" | T-204: one ID, semver releases; T-204's "What it changes" names T-159 but not T-162 |
| T-162 plan step 3; T-163's installer and owner guide | The update or the installer imports bundled themes | T-181: the first admin visit after a deploy installs them, in the browser (T-180) |
| T-159, "Explicitly deferred"; T-162's name, "by hand" | No in-CMS updater | T-162 and T-206: the admin screens are the main way (owner, 2026-12-20); Q5 keeps both |
| T-162, line 62 | "Package update and database migration are separate actions" | Migrations in the deploy, Cloudflare's convention (Q8) |
| T-159, "Explicitly deferred"; T-160 | The theme store is deferred; T-160 names none | T-204, T-179 and T-180 hand T-160 the store's accounts, the schema's address and the released-theme check (Q2) |
| T-159's outcome; T-163 | Zitadel for identity; setup after basic signup automated | Zitadel's app, role and grant steps can't be automated (Q10); the README's "Who it's for" |
| T-203; T-201's "Accepted limits" | Cloudflare's build token can't write to D1 | True of the token Workers Builds makes itself; a user token can be chosen; the Deploy button's is undocumented |

## The checker's findings, and what I did with each

A fresh agent checked the draft against every cited page and the repo. Its findings, in its
order:

1. **Merging on GitHub skips T-206's choice to stop**, and the site doesn't know its repo's
   address. Taken: said plainly in T-162 as the accepted case T-206 already has, and in Q5.
2. **The template's files never update.** Taken: a new section and Q6.
3. **A session secret in the database defeats the sealing of tokens at rest** (`docs/auth.md`).
   Taken: the recommendation is now the deploy making it once with `wrangler secret put` (Q11).
4. **Payload was misdescribed.** It advises migrating before the build. Taken: moved to that
   side.
5. **Previews don't use the live database; Version URLs do, and every Dependabot branch starts a
   preview build.** Taken: corrected, with a new section on what preview builds do.
6. **The T-163 "Deploy button" conflict was misquoted**, and T-159 accepts basic provider signup
   by hand. Taken: the row and Q10 narrowed to the steps after signup.
7. **Cloudflare Access was ruled out on a partial reading**, and the payment-details claim had no
   source. Taken: the claim dropped, Access judged again with path protection. It still doesn't
   fit, for the reasons now given.
8. **Better Auth: its migrations run from a route, and recovery, invitations, passkey sign-up
   and CPU were missing.** Taken: in Q10's costs; the "no in-Worker migrations" line reworded.
9. **Zitadel: "one administrator" and the System API were overstated.** Taken: softened.
10. **The `recast` fix leaned on hoisting.** Taken: replaced by its two options.
11. **The first publish needs setting up: a package must exist before trusted publishing, the npm
    organisation must be claimed, every package is private today, and `bin` scripts are left
    out.** Taken: a new section, and the owner action in Q1.
12. **A pre-release dist-tag spends the real version number.** Taken: semver pre-releases
    instead; Dependabot's handling marked unverified.
13. **The filter-repo recipe was incomplete.** Taken: exact paths with `--path-rename`.
14. **Conflict rows: T-162 never names Pages, and T-161 does; missing were T-162's name and its
    line 62.** Taken: the table corrected.
15. **The tickets' move in T-161 wasn't raised.** Taken: a short section. Not a question, as
    `tickets/README.md` already sets the direction.
16. **The spec's version split was understated.** Taken: a new section in T-164.
17. **Shopify was overstated** (it auto-updates unchanged themes; settings carrying over isn't
    stated). Taken: corrected.
18. **jsDelivr code runs with the admin's session; there's no CSP today; jsDelivr's advice was
    misquoted.** Taken: isolation and the integrity check added (Q7).
19. **"A failed build deploys nothing" has no source.** Taken: marked to check.
20. **The token and rollback claims needed qualifying.** Taken: d1-template's Deploy button
    noted, and the rollback caveat quoted and marked to check.
21. **Two OAuth citations pointed at the wrong page.** Taken: fixed.
22. **The Deploy button's secrets work in Wrangler repos only.** Taken: the template stays one.
23. **Unsourced lines** (licences, Ghost's and Directus's migrations on start, the templates
    search, WordPress 5.6, Ghost CLI's wording, `getPlatformProxy` cited to the wrong page).
    Taken: sources added or the line reworded. The licence facts are cited from the packaging
    agent's reading: WordPress
    ([licence](https://wordpress.org/about/license/),
    [theme requirements](https://make.wordpress.org/themes/handbook/review/required/)), Directus
    ([licence](https://raw.githubusercontent.com/directus/directus/main/license)), and Ghost,
    Payload and Astro by their npm `license` field.

Not disputed: none of its findings needed the owner to settle a disagreement between us. The
open points it raised that need a practice account are marked in place: the build token's D1
permission, setting a secret from the build, a rollback after a migration, a failed build not
deploying, what the template can set for preview builds, and Dependabot and pre-releases.

## Questions for the owner

One per item, in the order the stages come. Each says what I found, why it matters and what I
recommend.

**Q1. Licence and visibility, and claiming `@sitefreq` on npm (T-160, T-164; T-122's open
question).**

- **Found:** every comparable platform publishes public packages. Most are MIT (Ghost, Payload,
  Astro); WordPress is GPL and requires its directory's themes to be GPL-compatible; Directus
  moved to a source-available licence barring "Competing Use". The Deploy button needs the
  new-site template to be public.
- **Why it matters:** publishing, provenance and the Deploy button all assume public code, and a
  licence is hard to narrow once releases are out.
- **Recommended:** a public repo; MIT for the platform's and the design system's code; CC BY 4.0
  for the spec's text. The alternative is a source-available licence like Directus's, if stopping
  others from hosting Sitefreq for money matters more.
- **Your action:** claim the `@sitefreq` organisation on npm.

**Q2. What the first public release includes of the theme store (T-160).**

- **Found:** T-160 names no store and T-159 defers it, yet T-204, T-179 and T-180 give T-160 its
  accounts, the schema's address and the released-theme check.
- **Why it matters:** T-160 can't be cut without it, or it grows a store.
- **Recommended:** the store stays a later epic. T-160 takes three things:
  1. Root and Dark naming Sitefreq.
  2. T-204's version check (in T-180's Part 3).
  3. The schema at its exact-version jsDelivr address.

**Q3. The patches a site never receives (T-160).**

- **Found:** pnpm and npm apply patches and package extensions only in the project's own root, so
  a site installed from npm gets neither the Tiptap nor the Vue Router patch, nor the `recast`
  extension its build setup needs. Bundling the patched copies isn't safe: Vue Router and
  ProseMirror break with two copies.
- **Why it matters:** either a release works with no settings in the site, or every update has to
  change files in every site, which an update pull request can't do.
- **Recommended:** before T-160, each patch is fixed upstream or moved into the platform's own
  code through the library's API (Tiptap's extensions, Vue Router's history option). For
  `recast`, the plugin hands it its parser, or the build setup shipped to sites drops the plugin.
  Whether each can move is to check.

**Q4. Checks before Somefreq goes live (T-161).**

- **Found:** Workers Builds runs the site's own build command, and every site set up by the
  Deploy button builds this way. No Cloudflare page says in words that a failed build deploys
  nothing; to check.
- **Why it matters:** T-161 wants checks before anything goes live, and Somefreq should stay a
  site like any other.
- **Recommended:** Somefreq's build command runs its type check and tests before the build, and
  the browser checks stay with the platform's repo. The alternative is a GitHub Actions workflow
  that checks and then deploys: a stronger gate, but a deploy path no other site has.

**Q5. How a site owner updates (T-162).**

- **Found:** WordPress updates itself, which a Worker can't without a deploy. The others use a
  command or an image. For a site in a GitHub repo, the standard is an update pull request
  (Dependabot).
- **Why it matters:** it decides whether the CMS ever holds GitHub or Cloudflare credentials.
- **Recommended:**
  1. Dependabot groups the platform's packages into one pull request a release.
  2. The admin screens show the update and its warnings.
  3. The admin merges on GitHub.
  4. Workers Builds deploys it, and the first admin visit finishes it.
- **The cost:** the screen is advisory, as someone can merge without opening it (T-206's
  accepted case for a site deployed from a push). The site also needs its repo's address to link
  to the pull request.

**Q6. A thin template, and what updates can't change (T-162, T-163).**

- **Found:** the Deploy button makes a one-off copy; Dependabot only moves versions. So a site's
  deploy script, `wrangler.toml`, secrets and update settings stay as they were on the day it was
  set up.
- **Why it matters:** a release that needs a change there can't reach existing sites by itself.
- **Recommended:** the template runs only commands the platform's package ships, and settles what
  preview builds do. A release that needs a site file changed is a major whose notes give the
  steps, an accepted cost for now.

**Q7. How the update screen runs the new release's build (T-162).**

- **Found:** jsDelivr serves each npm version permanently. Code it serves would run with the
  admin's session, and the site has no Content-Security-Policy. Previews can't see the live
  themes, and Version URLs are public and use live data.
- **Why it matters:** T-206's warnings before an update need the new release's code in the
  browser before it's deployed.
- **Recommended:** load the builder from its exact-version address and run it in a Web Worker or
  sandboxed frame with no access to the session, checked against npm's integrity data where it
  can be; say so if it can't be fetched.

**Q8. When migrations run, and the rule that keeps them safe (T-162).**

- **Found:** Cloudflare's D1 templates and Payload's production advice migrate before deploying.
  A Worker rollback leaves D1 as it is, and wrangler undoes only a failed migration.
- **Why it matters:** a migration that breaks the running code breaks pages until the deploy
  lands, and a rollback can't undo it.
- **Recommended:** migrations as the deploy's first step, with an expand-and-contract rule for
  releases. To check on a practice account: whether the build's token can write to D1, and
  whether a rollback after a migration is allowed.

**Q9. How a new site is set up, and the template's name (T-163).**

- **Found:** the Deploy button copies a public repo to the owner's GitHub, makes the D1 database,
  builds and deploys, and asks for secrets on one page.
- **Why it matters:** it replaces the plan's terminal installer and gives every site Somefreq's
  build-and-update path.
- **Recommended:** a public new-site template with a Deploy button, and the first visit's setup
  screen (T-181) for themes and starter choices. The name is new vocabulary; I suggest
  `sitefreq-site`, for you to approve or rename.

**Q10. Who signs in to a new site (T-163, and the plan's provider boundary).**

- **Found:** after signup, Zitadel still needs an app, a role and a grant made by hand, and
  registration by API is off by default. Every comparable self-hosted platform keeps its own
  accounts, and Better Auth runs on D1 with passkeys.
- **Why it matters:** it decides whether setup can be done with no steps outside Cloudflare,
  which you asked for. It also changes an agreed boundary and much of `docs/auth.md`.
- **Recommended:** the site's own accounts (Better Auth on D1, passkeys) as the default, with
  Zitadel kept for sites that bring it. The costs to settle with it: mail for recovery and
  invitations, its migrations joining the gathered ones, and CPU. The alternative is Zitadel only,
  with a guided list of its console steps.

**Q11. The session secret on a new site (T-163).**

- **Found:** the Deploy button would ask the owner to type 32 random bytes. WordPress stores
  generated keys in its database, but here the secret is what makes a copy of the database
  useless (`docs/auth.md`, "Tokens at rest").
- **Why it matters:** nobody should make up a secret, and the sealing should hold.
- **Recommended:** the deploy makes it once with `wrangler secret put` when it isn't set, never
  logged. Whether the build's token may set secrets is to check on a practice account.

**Q12. Who becomes a new site's first admin (T-163).**

- **Found:** WordPress, Ghost, Payload and Strapi let the first visitor become admin, and
  unfinished WordPress installs have been taken over that way. Directus takes an admin email from
  its settings; Jenkins asks for a one-time secret.
- **Why it matters:** the plan rules out "the first public visitor".
- **Recommended:** if Q10 picks the site's own accounts, a setup code the owner chooses on the
  Deploy button's secrets page and types once on the first visit. With Zitadel, the plan's
  "confirmed signed-in human" stays.

**Q13. Where the spec's pages live once the design system moves (T-164).**

- **Found:** the platform's /docs reads the spec's pages from this repo, and 9 of the glossary's
  77 terms are the platform's.
- **Why it matters:** after the move the platform reaches the design system only through its
  package.
- **Recommended:** the spec's pages and glossary ship in the design system's npm package. The
  platform's glossary keeps its 9 terms and links to the spec's, as WHATWG's Infra is shared.
