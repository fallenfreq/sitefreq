---
id: T-269
name: "A site's type check passes from a stale cache"
epic: 'Split: a release to install'
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-28
related: [T-249, T-285, T-286]
---

## What happened

Somefreq's and test-site's checks (`vue-tsc --build`) read the editor's source and the api's built
types, which their configs don't list, and `--build` looks only at the dates of listed files. After a
change there, the commit check answered from the cache: on 2026-12-27 it hid a failure on main. GitHub
starts from a fresh clone, so it wasn't affected.

The same was true of the client's check after a change in `shared/` or `design-system/`, and of the
api's `compile` (`tsc --build`): its built types kept the old ones, so a fresh check of a site would
have compared against those.

## What changed

- The client's and the sites' `type-check` is `vue-tsc --build --force`: everything, each time.
- The api's `compile` runs `tsc -p` on its two configs, which compares what the files hold and rewrites
  only what changes.
- The client's config no longer lists the api's built types (T-249), which was for the cache.

A full check took about 25 to 30 seconds, where a cached one took 3 to 7. T-285 won most of
that back when little has changed.

Its review found that a commit that only deletes files ran no type check (T-286), and that a renamed api
source file left its old output, which other packages went on reading (fixed in T-285).
