---
id: T-352
name: "Setting up a site: the owner's guide"
epic: 'Split: setting up a site'
type: feature
state: unstarted
priority:
created: 2027-01-01
completed:
related: [T-162, T-163, T-348, T-350, T-351]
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
