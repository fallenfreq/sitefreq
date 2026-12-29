---
id: T-326
name: A page showing how much of the site's hosting allowances is used
epic: 'Split: setting up a site'
type: idea
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-163, T-302, T-306]
---

## Who it's for and the problem

An admin of a site on Cloudflare's free plan. The plan has daily allowances, most of them shared by
every site on the account: 10 ms of CPU a visit, Workers KV's 100,000 reads and 1,000 writes a day
(pictures, and drawings since T-306), D1's rows read and written, and storage. Running out shows only
as something failing: a picture not saved, a page not drawn, a visit refused. Nothing in the app says
how close a site is.

## What it could do

- An admin page showing, for today and recent days, what matters on the plan: CPU per visit (typical
  and highest), KV reads and writes, D1 rows read and written, storage used, each against its
  allowance.
- A Worker can't see its account's usage through its bindings. Cloudflare's GraphQL analytics API has
  it, with a read-only API token the site keeps as a secret: setting up a site (T-163) would make the
  token.
- To find out first: which numbers that API gives for a free account, how fresh they are, and the
  token's least permissions.
- One page with T-302's planned storage page (the "Picture storage" artboard of T-302's design): the
  room pictures and drawings use, and connecting R2 for more, which holds both (T-163).
