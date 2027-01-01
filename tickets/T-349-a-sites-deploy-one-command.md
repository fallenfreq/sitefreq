---
id: T-349
name: "A site's deploy, one command of the platform's"
epic: 'Split: setting up a site'
type: feature
state: done
priority:
created: 2027-01-01
completed: 2027-01-01
related: [T-162, T-163, T-341, T-348, T-351, T-354]
---

## Who it's for and the problem

A site's deploy is a line of commands in its own `package.json`: Somefreq's `cloudflare:deploy`
applies the migrations, deploys and builds the stylesheet, and its `cloudflare:preview` does the same
for staging. A site made by the Deploy button (T-348) gets no person to type its setup, so its
first deploy has to set up what Somefreq had set by hand, and every site would otherwise carry its
own copy of the line, to be kept in step with each release.

## What it should do

One command shipped in Sitefreq's package that a site's deploy calls, with a word for its staging
(T-163, its decisions: the deploy). Somefreq switches to them (test-site is never deployed). What it does,
in order:

- The site's addresses (`APP_ORIGINS`), when the site's settings don't name them, given to
  `wrangler deploy` (T-163, its decisions: the deploy): its own domains, read from Cloudflare, then
  its `workers.dev` address, made from the account's `workers.dev` name and the Worker's name when
  `wrangler.toml` doesn't turn it off, so a first deploy, whose Worker doesn't exist yet, has it
  too (the build's key reads the account's name and the domains, T-163, its trials; to find out:
  that a Worker not made yet reads as no domains). The first is the site's own address, the
  sitemap's: a domain that is the whole of its Cloudflare zone (example.com) before one under it
  (www.example.com), then alphabetical, and `workers.dev` last (owner, 2027-01-01: the bare domain is
  what most owners mean by the site, and a rule from the names alone is predictable; an owner who
  wants another first names the list in the site's settings). A custom domain the owner
  adds in Cloudflare's dashboard stays through a deploy whose `wrangler.toml` has no `routes`, so
  the starter has none: Wrangler 4.176 changes a Worker's custom domains only when its config lists
  some (then replacing them with that list), and Cloudflare's docs say dashboard-only routes are
  kept by leaving `routes` out (checked 2027-01-01, not tried).
- The Worker's name (`CLOUDFLARE_WORKER_NAME`, which the Logs page reads, T-351), given the same
  way from the `wrangler.toml` it deploys, as the button's form can rename the project.
- The migrations, then `wrangler deploy`, then the stylesheet, as `cloudflare:deploy` does now.
- The session secret (`SESSION_SECRET`), made once when the site has none: 32 random bytes, set as
  the host's secret, never shown or logged; later deploys leave it.
- The failed-build subscription (docs/hosting.md, "Failed deployments"), made when missing, for
  the queue and Worker the site's `wrangler.toml` names (the trial's script had both written in, so
  only the imported trial site got one).

What's Cloudflare's (Wrangler, the addresses, the subscription, the secret) lives in Cloudflare's provider file
only; another host brings its own. The build's own key may do each of these (T-163, its trials).

The command is `sitefreq-deploy`, and `sitefreq-deploy staging` for staging (the owner's names,
T-163, its decisions: the deploy), as `sitefreq-stylesheet live` takes its word. The subscription is
checked on every deploy and made only when missing, as migrations are: the button gives no
first-deploy step to hang it on, and the check took about two seconds. A new site starts with
staging off (T-163, its decisions: staging), so staging's command, for now, does what Somefreq's
`cloudflare:preview` does, for a site that set its staging up itself; making staging's database and
storage is T-354's.

## Found when picked up (2027-01-01)

Read on the owner's account under a made-up Worker name: a Worker not made yet has no domains (an
empty list, not an error), and asking for its secrets answers 404 with Cloudflare's code 10007
("This Worker does not exist"), apart from any outage. Wrangler 4.176's `deploy --secrets-file` puts
a secret up with the code, leaving the other secrets, so the site never runs without its session
secret, and `--var` gives a variable the same way.

## Built (2027-01-01)

`sitefreq-deploy` in the api package (`api/src/node/deploy/`, Cloudflare's part in its own file, as
build-time code stays out of `src/providers/`, which the Worker runs). Two reviews, of the plan and
of the code; their fixes are in: the Worker and account are the ones Wrangler deploys to (Cloudflare's
build names the Worker), the secret is piped to Wrangler, never a file, a `SESSION_SECRET` in
`[vars]` counts as the site's, as any setting it names does, and the whole deploy is the site's own
settings, Wrangler's top level, chosen once for every step (`CLOUDFLARE_ENV` set empty), so the checks
ask about the Worker deployed. Accepted limits:

- A site whose `wrangler.toml` lists its domains names `APP_ORIGINS` too: the deploy reads the
  addresses before Wrangler makes those domains (docs/hosting.md, "The Worker").
- A site that renames Renovate's branches keeps its own staging line (docs/sites.md).
- Two first deploys of a new site at once could each make a secret, the second winning; only what
  was sealed between them is lost.
- The queue's subscriptions are read one page (20) at a time; a queue holds one site's.
- Somefreq's older build key listing subscriptions: tried on its first switched deploy
  (2027-01-01), allowed; the subscription is there.
