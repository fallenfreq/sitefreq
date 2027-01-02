---
id: T-352
name: "Setting up a site: the owner's guide"
epic: 'Split: setting up a site'
type: feature
state: done
priority:
created: 2027-01-01
completed: 2027-01-02
related: [T-162, T-163, T-348, T-350, T-351, T-361]
---

## Who it's for and the problem

The owner's draft guide in T-163 ("Setting up your site") is for the dropped local installer.
Someone who doesn't write code needs the steps for the Deploy button, in the order that makes the
first admin work.

## What it should do

A guide in the docs, once T-348, T-350 and T-351 are built:

- Before you start: a GitHub account, a Cloudflare account, and Zitadel, on its free cloud plan or
  your own.
- In Zitadel, in this order: sign up (your account lands in its first organisation), then in that
  same organisation make a project for the site and a service user, give the user Project Owner
  Global (as the console names it) on that project only, with no organisation role, and make its key with no expiry date. One line
  says why: so the key can't touch your own account, and the site keeps it to look after its
  sign-in (T-163, its decisions: signing in).
- Press "Deploy to Cloudflare": pick "Create new" for each resource, give the second KV namespace
  a name of its own (the form names both after the Worker, and a namespace's name is its account's
  only once), type Zitadel's address, the key and your email, and untick "Enable Preview builds",
  which the starter can't turn off (T-348): a new site has no staging (T-163, its decisions:
  staging).
- Open your site and sign in with the account you signed up with (its email verified, the one
  you typed): you're its admin. Then connect Cloudflare in the admin (T-351), and
  approve the GitHub app that merges updates (T-162).
- Your own domain: links to Cloudflare's own docs, not steps of ours, as neither part can be done
  for the owner (owner, 2027-01-01). The domain has to be on Cloudflare first, which is done at
  whoever sells it (its nameservers); then it's added to the Worker as a custom domain
  (developers.cloudflare.com/workers/configuration/routing/custom-domains), where Cloudflare makes
  its DNS record and certificate, which takes permission to change the domain's DNS that the site's
  key doesn't have (T-351). Then deploy again, which gives the site the new address (T-163, its
  decisions: the deploy).
- Updates: what Dependabot does, and the Update button and its switch (T-162); Renovate for those
  who prefer it.

Written from a real run through it, with its screens as they are then.

## Found when picked up (2027-01-02)

Run through on the owner's accounts with 0.10.3's starter (throwaway Zitadel project and service
account `t352-site`, repo `sitefreq/t352-site`, Worker `t352-site`):

- T-162 isn't built, so the guide has no GitHub app to approve and no Update button: its updates
  part says what Dependabot does now, and that updating from the admin is planned.
- The console says "Service Accounts" and "Personal Access Tokens", not service user and key, and
  the site's button is "Log in", not Sign in: the setup messages, the form's description and the
  docs now use the screens' words.
- The form fills in the database's and queue's names from `sitefreq-site` as well as the two KV
  namespaces', whatever the project is named; "Enable Preview builds" is a switch, on.
- Claude can't type a key into a form, so the run deployed with a placeholder for
  `ZITADEL_SERVICE_TOKEN`. Later the same day Claude made both keys and the owner pasted them: the
  token deployed, the first Log in made the owner admin and set up the design, and the Hosting key
  was saved and read the logs. The run added **Rotate** (a secret's value box is behind it, then
  **Deploy**, not **Save version**) and Cloudflare's **Review token** and **Create token**.
- A new site logs an Error on every visit until its first admin opens it: T-361.
- A renamed queue works: the button writes the names into the site's `wrangler.toml`, and the
  deploy subscribed `t352-site-deployments` to failed builds.
- An owner whose email isn't verified isn't made admin and isn't told why (docs/auth.md), so the
  guide's Zitadel part ends with checking it, and ticking **Email Verified** if not.
- Not yet seen: Dependabot's pull request on a starter site (pnpm 12's lockfile). The trial site
  stays until the first release after this lands shows one, then goes with the other trial
  resources.
