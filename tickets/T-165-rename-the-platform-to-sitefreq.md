---
id: T-165
name: 'Rename the platform to Sitefreq'
epic: 'Split: site from platform'
type: chore
state: done
priority:
created: 2026-12-12
completed: 2026-12-12
related: [T-151, T-161]
---

This repo becomes the platform, named Sitefreq (the owner's choice; it keeps the `sf-` prefix
meaningful). Somefreq stays the demo site's name. Done first in stage 1, so new packages start
under the platform's name (T-151) and Somefreq's own repo later (T-161) starts out pointing at the
right one.

1. Check that the Cloudflare Pages project keeps deploying after a GitHub rename, before renaming.
2. Rename the GitHub repo `fallenfreq/cfp-stack` to `fallenfreq/sitefreq`.
3. Rename the workspace packages from `@somefreq-app/` to `@sitefreq/`, and the root's
   `somefreq-app`.
4. Update where the project is named: `README.md` and `CLAUDE.md`'s titles, the glossary page's
   repository link, and `docs/hosting.md`.

Somefreq's own things keep its name until it moves out: the Pages project (`cfp-stack`, which
deploys somefreq.com), the D1 database and the domain. Check the domain sitefreq.com with a
registrar before relying on it.
