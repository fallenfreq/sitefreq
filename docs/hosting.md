# Hosting

What runs a site in Cloudflare, from the site's own repo; this repo deploys nothing. Signing in's
provider is in `docs/auth.md`, "Zitadel". Wrangler is the site's devDependency, so the `wrangler`
commands here run from the site's folder as `pnpm exec wrangler …`. Somefreq's own Worker,
database and settings are in its repo's README (`fallenfreq/somefreq`).

## The Worker

- **A site is one Worker**, its settings in its `wrangler.toml`: its server
  (`server/index.ts`, the platform's server with the site's settings) and its built pages
  (`dist/`). Cloudflare serves a file that's there without asking the server. There's
  no SPA setting, so any other address reaches the server, as does `/` (`run_worker_first`): it
  answers the platform's own (`/trpc`, `/auth/…`, `/styles/sf-system`, `/uploads/…`,
  `/page-content/…`, `/problem-reports`, `/maintainer-docs/…`, `/sitemap.xml`, `/robots.txt`) and gives the app's page
  for the rest,
  which shows the page at that address or says there's none, drawn ahead of time where it can be
  (docs/sites.md, "Its server").
- **From the site's `wrangler.toml`:** the bindings (D1, and KV for pictures and drawings), the variables and the
  runtime (compatibility date and flags). The date is 2024-09-23 or later, with `nodejs_compat`: on an
  older one the server doesn't start, as the mail library ("Email") needs Node's modules. Secrets are
  kept in Cloudflare ("Settings").
- **Logs:** `pnpm exec wrangler tail` follows the Worker's. Workers Logs keeps them in the
  dashboard (the Worker's Observability, with `[observability]` on in `wrangler.toml`), each
  request with its CPU time (`$workers.cpuTimeMs`). On Cloudflare's free plan a request gets 10 ms
  of CPU; waiting on D1 doesn't count.
- **Built by Cloudflare** (Workers Builds) from the site's GitHub repo on every push to its
  `main`, with the deploy command running the site's script that calls the platform's
  `sitefreq-deploy`, such as Somefreq's:

    ```json
    "cloudflare:deploy": "sitefreq-deploy"
    ```

    From the site's folder, with the key and account Cloudflare's build has (`CLOUDFLARE_API_TOKEN`,
    and `CLOUDFLARE_ACCOUNT_ID` or `account_id` in `wrangler.toml`; run by hand, set them), on the
    site's own settings, the live site's (Wrangler's top level, over any other environment in its
    config and any `CLOUDFLARE_ENV`; staging's too), it:

    1. Checks, changing nothing: the site's addresses and its Worker's name, if its `[vars]` don't
       name them ("Its address" below; `CLOUDFLARE_WORKER_NAME`, "The site's key to its host"), and whether the Worker has
       its session secret (one in `[vars]` counts). Only Cloudflare's plain answer that the Worker isn't made yet or has none
       counts as none: any other stops the deploy, as a new secret over one there would leave all
       that's sealed with it unopenable (docs/auth.md, "Tokens at rest").
    2. Applies the migrations on live (docs/database.md, "Applying a migration on live"). One that
       fails stops the deploy before the code goes up.
    3. Puts up the code, giving it the settings its `[vars]` don't name and, when it has none, a session
       secret made then (32 random bytes, never shown or logged), in the same deploy.
    4. Stores the site's stylesheet built for this build (`sitefreq-stylesheet live`), so visitors
       get it without an admin's visit.
    5. Makes the failed-build subscription when it's missing ("Failed deployments").

    The Worker and account are the ones Wrangler deploys to: Cloudflare's build names the Worker
    (`WRANGLER_CI_OVERRIDE_NAME`), which Wrangler takes over the config's `name`. Other branches are
    built as previews ("Staging"). The checks run on GitHub, never in Cloudflare's build. A build
    that fails shows on the admin's Logs page ("Failed deployments"); its log says where it stopped,
    which can be after the migrations or the code went up.

- **Its address:** its custom domains, added in Cloudflare's dashboard (Cloudflare makes the DNS
  record and certificate), and its `workers.dev` address,
  `https://<Worker's name>.<account's subdomain>.workers.dev`, unless `wrangler.toml` turns it off.
  With no `routes` in `wrangler.toml`, a deploy leaves the dashboard's domains; a config that lists
  some replaces them with its list, and turns `workers.dev` off unless it says `workers_dev = true`.
  Previews have their own ("Staging"). The deploy gives the site its addresses (`APP_ORIGINS`) read
  from Cloudflare: a domain that is its whole zone (example.com) before one under it
  (www.example.com), then alphabetically, then `workers.dev`; the first is the site's own, the
  sitemap's. A domain added later reaches the site at its next deploy. A site that names
  `APP_ORIGINS` in its `[vars]`, as Somefreq does, keeps its list (not as a secret, which a deploy's
  setting would clash with). A site whose `wrangler.toml` lists its domains names `APP_ORIGINS` too:
  the deploy reads the addresses before Wrangler makes those domains.
- **The route and dev:** `wrangler dev` gives the server the route's address in place of the one
  the browser used, unless told `--infer-origin-from-routes=false`, which a site with a route
  passes in its `dev` command, as Somefreq's does. The server builds its own addresses from the
  request's, so without it signing in on the dev server comes back to the live address, which the
  provider refuses (T-205).

## Staging

A site's staging copy (`docs/sites.md`, "A staging copy") is, on Cloudflare, a Worker Preview
named `staging`, with its own data, at
`https://staging-<Worker's name>.<account's subdomain>.workers.dev`.

- **Built from Renovate's branch only:** Cloudflare builds a preview for every branch that isn't
  production, with no way to choose which. The preview command in the Worker's build settings runs
  the site's script that calls `sitefreq-deploy staging`: on `renovate/sitefreq` it applies
  staging's migrations, then `wrangler preview --name staging`, so the address stays the same
  whatever the branch is called; on any other branch it does nothing. In Somefreq's
  `package.json`:

    ```json
    "cloudflare:preview": "sitefreq-deploy staging"
    ```

    It's built alongside the site's checks, not after them, so a version that fails them still
    reaches staging. Its result is a check on the branch, "Workers Builds: <Worker's name>", which a
    site whose releases go live by themselves waits for on Renovate's branch (docs/sites.md, "Going
    live by itself").

- **Its own data:** a preview takes none of the top-level bindings or variables, so its
  `wrangler.toml` has a `previews` block with its own D1, KV and variables. It never touches
  live's. Wrangler's migrations command doesn't read the `previews` block, so staging's migrations
  are applied through a config of their own (Cloudflare's way:
  `wrangler.preview-migrations.toml`).
- **The build's key:** applying staging's migrations needs D1 Edit on Workers Builds' key (My
  Profile, API Tokens), which a key Cloudflare makes now has; an older one gets it added there. It
  covers every database in the account, live's too; the build can already put up code bound to
  live's data.
- **Filling it:** once, from a copy of live (the sign-in sessions left out), by hand for now
  (T-319). Every row copied is a row written, and each index entry another. On the free plan all
  the account's databases share one daily allowance of rows written (100,000, reset at 00:00 UTC),
  and past it every database refuses queries, live's included, until the reset; a small site's
  copy can use most of it. So staging is refilled rarely, and just after midnight UTC. The paid plan
  has no daily allowance.
- **Signing in:** through the site's dev project, with the staging address registered there
  (docs/auth.md, "Zitadel (the current provider)").
- **Secrets:** staging's are set for previews only (`wrangler preview base-config secret put`),
  before the first preview is built: one set later reaches only previews built after it.
- **Open, like the live site:** staging shows only what's published unless someone signs in
  through the site's dev project, and Cloudflare tells search engines to leave a workers.dev
  preview out. Turning previews' addresses on (`preview_urls`) gives each deployed version one too,
  on live's data; it can't sign anyone in (the provider doesn't know its address), so it shows only
  what the live site shows anyone.

## D1

A site has one database, bound as `DB`; its name and id are in its `wrangler.toml`. Every
deployment shares it, except a staging copy, which has its own ("Staging"). Its migrations and how they're applied: `docs/database.md`,
"Migrations", "Applying a migration on live". Time Travel (`wrangler d1 time-travel`) puts it
back to an earlier moment, within 7 days on the free plan: after a deploy that went wrong, to a
moment just before it (the deploy's time, in its build log), by a person.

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

## Pictures

Pictures people add are kept in Workers KV, bound as `PICTURES`, each under its ID, with a row in D1
(`site_pictures`) saying what it is. The server answers them at `/uploads/<id>`. The free plan keeps
1 GB in KV for the whole Cloudflare account, and takes 1,000 writes a day, which drawings share
("Drawings").

A site has it by this in its `wrangler.toml`, which needs no ID: `wrangler deploy` makes the namespace
the first time, and `wrangler dev` keeps its own on the machine. An environment (`[env.dev]`) needs its
own, as Wrangler carries no binding over to one. A site without it works, but no picture can be added.

```toml
[[kv_namespaces]]
binding = "PICTURES"
```

A restore of D1 to an earlier moment doesn't bring back a picture deleted since, and leaves the files
of pictures added since with no row, unused.

## Drawings

Pages and collections drawn ahead of time (docs/sites.md, "Its server") are kept in Workers KV,
bound as `DRAWINGS`: each drawing's page part, and each page's content at the version drawn, under
its page's or collection's own prefix. Their rows in D1 say which is current. A visit streams them
into its answer: read from D1 instead, a large page costs more of Cloudflare's CPU than the free
plan's 10 ms. A site has it as it has `PICTURES` ("Pictures"); without it nothing is drawn ahead
of time, and pages are drawn in the visitor's browser.

```toml
[[kv_namespaces]]
binding = "DRAWINGS"
```

On the free plan, the account's KV allowances are shared with pictures and with staging:

- **Reads, 100,000 a day:** a drawn visit reads two (one for a collection), and each picture on the
  page one more, so a page with five pictures takes about 14,000 visits a day. Once they're used up,
  pages are answered undrawn until 00:00 UTC.
- **Writes and deletes, 1,000 a day each:** a drawing stored writes one or two, and deletes the ones
  it replaces; a release draws every page and collection again, on staging too. Once writes are used
  up, drawings aren't stored (and pictures can't be added) until 00:00 UTC, and pages are answered
  undrawn; deletes used up leave old copies, which only take room.
- **Seen everywhere within about a minute:** until a new drawing's copy is, a visit elsewhere may
  get the page undrawn.

A restore of D1 to an earlier moment leaves its drawing rows naming copies deleted since, and page
numbers and versions used since are used again: delete the drawing rows after it
(`DELETE FROM page_drawings` and `DELETE FROM collection_drawings`), and the next admin visit draws
everything again, writing each page's content afresh. Until a rewritten copy is seen everywhere, a
visit elsewhere may get its old one, for about a minute. Copies no row names stay until their page
or collection is deleted.

## Problem reports

A bug in a browser is sent to `/problem-reports` and written to the Worker's logs, beside the
server's own (docs/errors.md, "Reports of browser problems"). Anyone's browser sends them, so the
server counts them with Cloudflare's rate limiter, bound as `PROBLEM_REPORTS`: more than 10 a minute
from one address are dropped, as the free plan's logs stop for the day once they reach 0.5 GB,
taking the server's own lines with them. The limiter counts in each of Cloudflare's locations, not
exactly, so many addresses at once get through: that's Cloudflare's protection of the site as a
whole to stop.

A site has it by this in its `wrangler.toml`, which makes nothing in Cloudflare: the namespace is a
number, the template's `1001`. Workers on one account with the same number share its counts, so a
visitor's reports to two sites there count together; that fits, as the logs' allowance is the
account's too. An environment (`[env.dev]`) needs the
binding written again, as Wrangler carries none over to one; `wrangler dev` counts on the machine. A
site without it takes no reports, so it can't be flooded through them.

```toml
[[ratelimits]]
name = "PROBLEM_REPORTS"
namespace_id = "1001"
simple = { limit = 10, period = 60 }
```

## Logs

An admin reads the site's recent logs on its Logs page (`/admin/logs`): newest first, 50 at a time
back as far as the logs are kept, problems only (errors and warnings) unless that's turned off. Each
entry says when, its level, whether the server, a visitor's browser or a failed deployment logged
it, its text, and the address it's about: a page, or a deployment's log ("Failed deployments"). An
entry reaches the logs up to a minute after it happens.

The page reads them through one reader (`api/src/logs/`), put together in `api/src/logs/index.ts`,
the one place naming its provider; another provider is one more file in `api/src/providers/`.
Cloudflare's (`api/src/providers/cloudflareLogs.ts`) reads Workers Logs, which the free plan keeps 7
days, with the site's key to its host ("The site's key to its host"). Without it, the page says why:
the key isn't added yet, or the host's settings lack part of it, or the site isn't connected at all.
A key Cloudflare refuses is said, with where to replace it. Each links to the Hosting page, but a site
not connected, and a refused key set in the host's settings, which is replaced there.

Staging and live are one Worker, so their entries are in the same logs: live's page shows those of
no preview, staging's those of its own (`CLOUDFLARE_PREVIEW_NAME`, below).

## The site's key to its host

The running site asks its host for things: its logs, and the setting up of Cloudflare's own email
("Email"). It does so with one key, its own: an admin pastes it on the Hosting page (`/admin/hosting`), or it's
set in the host's settings, which win as a group ("Settings"). The page asks the hosting's provider
what connecting takes (`api/src/hosting/`, the provider named in `api/src/hosting/index.ts`), so another
host brings its own way; every feature gets the connection from that one place. A pasted key is
checked with the host before it's kept, sealed with the site's secret (docs/auth.md, "Tokens at rest"),
and never sent to the browser or shown again, but for its last four characters, as the host's own
list of keys shows them; it's replaced by pasting another, and taken away by
deleting it at the host. A key that won't open (the site's secret changed without keeping the previous
one) counts as none. Staging has its own database ("Staging"): its key is its own, or the one copied
with live's data if its secret is live's.

Cloudflare's (`api/src/providers/cloudflareHosting.ts`): the page links to Cloudflare's new-key page
filled in, named `Sitefreq: <Worker name>`, for the whole account, with the permissions the site uses:
Observability Read (the logs), Email Sending Edit and Email Routing Addresses Edit (email). The owner
makes it and pastes it back; Save asks Cloudflare which accounts the key reaches and keeps the one,
so the key's account is its own. No DNS permission: a key the site keeps for good can't repoint its
domain.

| Setting                    | Kind     | What it is                                                                                 |
| -------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `CLOUDFLARE_WORKER_NAME`   | variable | The Worker's name, given by the deploy unless `[vars]` names it; without it, not connected |
| `CLOUDFLARE_RUNTIME_TOKEN` | secret   | Optional: the key, set by hand, in place of a pasted one                                   |
| `CLOUDFLARE_ACCOUNT_ID`    | variable | With `CLOUDFLARE_RUNTIME_TOKEN`: its account. Both or neither                              |
| `CLOUDFLARE_PREVIEW_NAME`  | variable | Staging's alone (`[previews.vars]`): its preview's name, `staging`                         |

A preview takes none of the top's variables or secrets ("Staging"), so staging names its own in
`[previews.vars]`, and a key set by hand for it with `wrangler preview base-config secret put
CLOUDFLARE_RUNTIME_TOKEN`.

The site has two Cloudflare keys, each for its own time:

| Key                        | Set by                                               | Used                  | May                                       |
| -------------------------- | ---------------------------------------------------- | --------------------- | ----------------------------------------- |
| `CLOUDFLARE_API_TOKEN`     | Cloudflare's build (its name, not ours)              | While the site builds | Deploy: code, migrations, secrets, queues |
| `CLOUDFLARE_RUNTIME_TOKEN` | The owner, pasted on the Hosting page or set by hand | While the site runs   | Read logs, set up Cloudflare's email      |

## Failed deployments

A deployment that fails is written to the site's logs as an error, so the admin's Logs page shows it
among the problems, from Deployment: where it was going (live, staging or a preview), its branch
and commit, and the address of the host's log of it, which says where it stopped. The platform
defines it (`api/src/deployments/`), the same for every host; a host only adds how it learns of one,
named in `api/src/deployments/index.ts`. A host that can't tell reports nothing, and the page can't
say so. One to live or staging is also emailed to whoever gets alerts ("Email"); a preview's isn't, as
it's a developer's work under way.

Cloudflare's (`api/src/providers/cloudflareDeployments.ts`): Workers Builds sends a failed build's
event to a queue by an event subscription, and the site's Worker consumes the queue. Every branch's
failed build is reported: `main`'s is live's, Renovate's `renovate/sitefreq` staging's ("Staging"),
any other's a preview's. A failure stays on the page as long as the logs keep entries (7 days on the
free plan). Staging's and a preview's show on live's page, as a preview doesn't consume queues. The
free plan includes Queues (10,000 operations a day).

A site has it by a queue, made before its first deploy (`wrangler deploy` refuses a consumer of a
queue that isn't there), and its subscription, which the deploy makes when it's missing ("The
Worker"). From the site's folder, here for a Worker named `somefreq`:

```sh
pnpm exec wrangler queues create somefreq-deployments
```

and this at the top of its `wrangler.toml` (live's: an environment such as `[env.dev]` takes no
consumer from it, and needs none). The platform's server takes every queue's messages as its
failed deployments, so a site consumes one; the deploy stops for more:

```toml
[[queues.consumers]]
queue = "somefreq-deployments"
```

## Email

A site sends email once an admin sets it up on its Email page (`/admin/email`). It's optional, and
everything about it is kept in the site's database, set on that page: nothing goes in the host's
settings, but Cloudflare's own email needs its binding in the site's config. "Sent with" chooses the
way, with nothing chosen at first.

- **Sent with a mail account** (`api/src/providers/smtp.ts`): any that takes SMTP, by its server, port,
  user name and password, whichever host the site is on. The account is signed in to before it's saved.
  The connection is always secure: port 465's from the start, any other's by asking the server
  (STARTTLS), and a server that can't, or whose certificate is wrong, is never sent the password.
  Cloudflare doesn't let a Worker use port 25. Some services (Gmail) want a password made for apps in
  place of the account's own.
- **The password** is sealed with the site's secret (docs/auth.md, "Tokens at rest"). No page or log
  shows it, and it's kept for the server and user name it was typed for: changing either asks for it
  again.
- **Sent with Cloudflare** (`api/src/providers/cloudflareEmail.ts`): Cloudflare's own email, offered
  when the site's `wrangler.toml` has the binding below; a site already set to it shows it without,
  and says it sends nothing. Sending goes through the binding alone, with no key. Setting it up,
  changing From and saving an alerts address use the site's key to its host ("The site's key to its
  host"): the From address's domain, or its nearest parent, must be a domain on the site's
  Cloudflare account, and is turned on for sending if it isn't, which adds its DNS records. The page
  says whether it's ready, and links to Cloudflare's email sending settings when a record is in the
  way. Cloudflare's free plan sends only to addresses confirmed on the account: enough for alerts,
  not for visitors. Each alerts address is registered when it's saved, Cloudflare emails it a link,
  and the page shows "Waiting for you to confirm" until it's followed; saving it again sends another
  link, though not within a few minutes of the last.
- **DMARC**: turning a domain on adds Cloudflare's strict DMARC record (`p=reject`) only when the
  domain has none. Keep it only if Cloudflare is the domain's sole sender; if another service sends
  as the domain too, add a record of `p=none` first, which is kept
  ([Cloudflare's domain configuration](https://developers.cloudflare.com/email-service/configuration/domains/)).
- **Alerts** are the emails about the site itself. What sends one names its kind
  (`api/src/email/people.ts`), never an address: who gets each kind is a table, a row for each kind and
  address. There's one kind so far, a problem with the site: a failed deployment ("Failed deployments").

How it's sent is behind one shape (`api/src/email/sender.ts`), in two parts: sending, and the Email
page's jobs (the From address's own step, whether it's ready, and the addresses it may send to), which
may use the site's key. Each way's code is one file, named only in `api/src/email/index.ts`, and
nothing that sends an email knows it. Another way needs a file of its own there, its settings and its
place on the page.

A site offers Cloudflare's way by this in its `wrangler.toml`, at the top and for its previews, as a
preview, staging among them, takes none of the top's bindings ("Staging"); an environment such as
`[env.dev]` names its own too. Locally it's simulated, so nothing is really sent:

```toml
[[send_email]]
name = "EMAIL"

[[previews.send_email]]
name = "EMAIL"
```

## Settings

Variables are the site's `wrangler.toml`'s `[vars]`, and those its deploy gives when `[vars]`
doesn't name them (`APP_ORIGINS`, `CLOUDFLARE_WORKER_NAME`: "The Worker"). Secrets are set in the dashboard or with
`wrangler secret put NAME`. For development, the site's `.dev.vars` holds both and overrides the
variables; for one of wrangler's environments, `.dev.vars.<environment>` in its place, as
test-site's `dev` has (`test-site/.dev.vars.dev.example`). A site's own settings, such as
Somefreq's map key, are read by its calls (docs/sites.md, "Its calls").

Where a secret is kept depends on when it exists. One there before the site runs, set by a person or
the deploy (`SESSION_SECRET`), is a setting of the host's: the site only reads it, so any host's way of
setting one works. One the site gets while it runs, typed on an admin page or set up by the site itself
(sign-in's, docs/auth.md, "Zitadel"), is sealed in its database (docs/auth.md, "Tokens at rest"): the
site can't write its host's settings without a key that could also replace its code, and the database
is the same on every host. When both are there, the host's setting wins, taken as a group where a
provider's settings go together, so settings set by hand keep working and nothing replaces them.

| Setting                                                                                                                          | What it is                                               |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `OIDC_*`, `APP_ORIGINS`, `SESSION_SECRET*`, `ZITADEL_PROJECT_ID`, `ZITADEL_SERVICE_TOKEN`, `ADMIN_EMAIL`, `DEV_INSECURE_COOKIES` | Signing in: `docs/auth.md`, "Settings"                   |
| `CLOUDFLARE_*`                                                                                                                   | The site's key to its host: "The site's key to its host" |

## Setting a site up

With Cloudflare's Deploy button, which copies the starter (`starter/README.md`) into the owner's
GitHub, makes its database, storage and queue, asks for signing in's settings (`docs/auth.md`,
"Zitadel", set up by the site itself), and builds and deploys it ("The Worker"):

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/fallenfreq/sitefreq/tree/starter)

Then steps 7 and 8 below. By hand, for a site of its own such as Somefreq:

1. A D1 database (`wrangler d1 create`); its name and id go in the site's `wrangler.toml`.
2. Zitadel (`docs/auth.md`, "Zitadel"): set up by hand, its ids go in its `wrangler.toml`'s `[vars]`;
   set up by the site itself, a project and a service user, whose key and the owner's email are
   secrets (step 5).
3. The failed deployments' queue ("Failed deployments"), and for Cloudflare's own email its binding
   ("Email").
4. The Worker: `pnpm exec sitefreq-deploy` from the site's folder, with `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID` set, makes it, with its tables, addresses, session secret and failed-build
   subscription ("The Worker"); then in its Settings → Builds, connect the site's GitHub repository.
   A domain is added in the dashboard, then deployed again ("Its address" in "The Worker").
5. The other secrets ("Settings").
6. Any rows of the site's own it needs.
7. The design: open the site and sign in as an admin, which sets it up (docs/themes.md, "A new site's
   design"). Until then its pages show unstyled. Set up by the site itself, the owner's first sign-in
   makes them its admin (`docs/auth.md`, "Zitadel").
8. The site's key to its host, pasted on its Hosting page once signed in as an admin ("The site's
   key to its host").
