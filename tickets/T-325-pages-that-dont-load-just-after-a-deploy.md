---
id: T-325
name: "Pages that don't load just after a deploy"
epic: 'Split: updating a site'
type: bug
state: unstarted
priority:
created: 2026-12-29
completed:
related: [T-142, T-162, T-237, T-314]
---

## Who it's for and the problem

Whoever opens a site in the first minute or two after a deploy. The page may say "This page couldn't
load. Refresh to try again.", though nothing is wrong with the new version.

Each deploy gives the app's files new names. The new version reaches Cloudflare's servers one by one, so
a browser can get the new page from one and ask another, still on the old version, for its files.
Cloudflare says so of every deploy, all at once or gradual ("Version skew and static assets"), and that
it takes "up to a few seconds". Seen on Somefreq with 0.4.0 (2026-12-29): deployed about 19:09:40 UTC, an
admin page failed at 19:09:55, the main file and 6 of the 54 others checked were missing at 19:10:26, one still at 19:11:04,
none after. A refresh put it right, and nothing wrong was kept by the browser or Cloudflare.

A tab open from before a deploy is another case, and stays so: its files are gone for good, and it's told
to refresh, as it may have unsaved edits (client/README.md, "New versions").

## What it should do

- Somebody opening a page just after a deploy gets it, with nothing to press.

## What was looked at

- **Suggested: the page tries again by itself, only while the app hasn't started.** Nothing can be
  unsaved yet, so a reload loses nothing. Once or twice, a few seconds apart, then today's words. The
  place that says those words already knows the app's code didn't load (docs/sites.md, "Its page"), so
  it's small, but it's in each site's own `index.html`. Once the app has started, the message stays as
  it is.
- **Keeping the last release's files in the next one** helps the tabs open from before, not this: an old
  server still hasn't the new files. Cloudflare's way round that is two deploys, the new files first and
  the new page after, for every release.
- **Cloudflare's version affinity** keeps a browser on one version of a gradual deployment. Its docs say
  this case can still happen while a deployment spreads.
- **The server fetching the file from the other version's own address** is what an adapter for Next.js
  does, as an experiment: much more than this is worth.

## Questions when picked up

- How many tries, and how far apart: measure a few deploys, as one was measured here.
- Whether a missing file is answered 404 to a signed-in browser too. Before 0.4.0 the server answered it
  with the app's page and 200; since T-314 it's 404 signed out. client/README.md, "New versions", still
  says the first.
