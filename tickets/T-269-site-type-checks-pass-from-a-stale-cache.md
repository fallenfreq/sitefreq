---
id: T-269
name: "A site's type check passes from a stale cache"
epic: 'Split: a release to install'
type: bug
state: unstarted
priority:
created: 2026-12-27
completed:
related: [T-249]
---

## What happens

Somefreq's and test-site's checks (`vue-tsc --build`) read the api's built types and the editor's
source, which their configs don't list, and a check's cache watches only listed files. After a change
there, the commit check can answer from the cache: Somefreq printed "Done" while a forced run failed
(T-249's review, 2026-12-27). CI starts from a fresh clone, so it isn't affected.

## What should happen

An api or editor change that a site doesn't fit fails the site's check in the commit check too. The
client's own check has this for the api since T-249 (it lists the api's built types); the sites read the
editor as source, which listing would check under the site's settings, so the way is still to find.
The client's cache doesn't watch `shared/` or `design-system/` either, which it and the api's built
types read as source (not tried).
