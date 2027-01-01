---
id: T-354
name: 'Turn staging on for a site'
epic: 'Split: updating a site'
type: idea
state: unstarted
priority:
created: 2027-01-01
completed:
related: [T-163, T-319, T-348, T-349, T-351]
---

A new site starts with staging off (T-163, its decisions: staging): the Deploy button makes
nothing for it, and a second database set up costs about 20,600 rows written, a fifth of the free
plan's daily allowance. An owner who wants to try an update on a copy before it goes live has no
way to get one without setting it up by hand, as Somefreq's was.

A switch in the admin that turns it on: staging's database and storage made when missing, as the
deploy makes what's missing (T-349), and Cloudflare's preview builds turned on with the right
command, which the button's default (`npx wrangler preview`) isn't (T-163, its trials). Staging's
deploy gives it no settings, so its Worker's name (`CLOUDFLARE_WORKER_NAME`, and
`CLOUDFLARE_PREVIEW_NAME`) has to be given too, or its Logs page isn't connected (T-351). Its first
fill, and what it writes against the day's allowance, is T-319's question too.
