---
id: T-353
name: "The platform's repo in the sitefreq organisation"
epic: 'Split: setting up a site'
type: chore
state: unstarted
priority:
created: 2027-01-01
completed:
related: [T-163, T-348]
---

Move `fallenfreq/sitefreq` to the `sitefreq` GitHub organisation, made on 2027-01-01 for the
product, before launch: the starter, a folder of this repo, is copied from there (T-348), so the
Deploy button's link names it and moves with it, and its repos read as the product's own,
with room for other people's access without sharing an account. GitHub sends the old address on,
but the checks, the release's npm provenance, Cloudflare's build connection and Renovate's install
each need looking at. Somefreq stays on the owner's account. The organisation's contact email is
Somefreq's for now, to change when Sitefreq has an address of its own.
