---
id: T-319
name: 'Refill a staging copy from live'
epic: 'Split: updating a site'
type: feature
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-313, T-354]
---

## Who it's for and the problem

Site owners with a staging copy (docs/sites.md, "A staging copy"). Staging is filled once from a
copy of live, by hand (T-313, "Try a pre-release on a staging copy of a site", its note on how
the copy was made): live's export doesn't import in its own
order, so the tables went first and the rows in the order their references need. A pre-release
that leaves staging's data wrong, or staging grown far apart from live, needs it filled again, and
a site by someone the owner doesn't know has no way to.

## Notes

- Every row copied, and each index entry, is a row written; on Cloudflare's free plan all the
  account's databases share one daily allowance (100,000, reset at 00:00 UTC), and past it live's
  refuses queries too. Somefreq's copy wrote about 89,000. A refill has to say what it will write
  and stay well under what's left of the day's allowance, or wait for the reset.
- `wrangler d1 export` holds up live's requests while it runs (a few seconds).
