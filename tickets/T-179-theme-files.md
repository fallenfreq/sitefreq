---
id: T-179
name: 'Theme files'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-116, T-159, T-160, T-177, T-180, T-182, T-185]
---

Waits on T-185: the files take the theme data shape it settles, not today's. The format below
and the plan's are to be redone from it, and the plan's per-token `kind` dropped (the spec
already gives each token's kind).

## Who it's for and the problem

The platform's themes are TypeScript data inside the reset seed, so they can only reach a site by
wiping its design. A theme should be a file that can be installed, shipped with a release or
handed to a site.

## What it should do

- One JSON file per theme in the platform's `themes/` folder: Root and Dark, keeping their IDs.
  Pink becomes Somefreq's own theme file (owner, 2026-12-15: it's Somefreq's Easter egg, and it
  tests a site's own themes from the start). The format is T-159's "Bundled theme file" (id,
  name, class, version, tokens, rules; no root flag, order or database ids), checked by a schema.
  Rules may be listed in any order: the stylesheet's order doesn't come from it (T-185's fourth review, owner item 5).
- The seed's theme data is replaced by the files, not kept beside them.
- A check proves the CSS made from the files is the CSS made today.
- A theme's ID means one exact release of it: once released (from the first release others can
  install, T-160), a change ships as a new file with a new ID and the same class (T-177); until
  then Root and Dark change under their IDs as today. The check that refuses a changed released
  theme comes with T-160.
