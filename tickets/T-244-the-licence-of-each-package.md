---
id: T-244
name: 'The licence of each package'
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-26
completed: 2026-12-26
related: [T-160, T-245, T-246, T-252]
---

No package says what licence it is under, and the one that does is wrong: there are no LICENSE files,
and `api/package.json` says `"license": "MIT"`. A package can't be published for others to install
(T-252) until each says its licence.

Decided by the owner (2026-12-24):

- The platform and the editor (`client`, `api`, `shared`) are under the Functional Source License,
  turning MIT after two years (SPDX `FSL-1.1-MIT`). The api's `MIT` is corrected to it.
- The design system's package (`design-system`) is MIT.
- The spec's text (`docs/design-system/`, kind `spec`) is CC BY 4.0.

- `eslint-config`, which sites build their lint on and which is published too, is MIT (2026-12-26, the
  owner taking Claude's recommendation): sites copy from it and extend it in their own repos, where the
  FSL's terms shouldn't reach, and shared lint configs are MIT by convention (Airbnb's, Standard's,
  Antfu's), as the design system is.

Each package gets its LICENSE file and its `license` field; the repo gets a root LICENSE and a line in
`README.md` saying which licence covers what. The FSL's text names the licensor and the year: Sitefreq's
name as the owner gives it.

Done (2026-12-26). The owner settled `eslint-config` as MIT, and the licensor as Michael Higginson
(a person's name, as Sitefreq is not a company). The root `LICENSE.md` is the FSL and covers
everything not listed otherwise, Somefreq and the test site included. The spec's pages share a folder
with pages of other kinds, so its CC BY 4.0 text is `docs/design-system/CC-BY-4.0.txt` and
`README.md` says which pages it covers, not a LICENSE file for the whole folder. Files from others keep their own
licence, said in `README.md`: the Material Symbols font (Apache 2.0, its text beside it, so it ships
with the client), and the copies of TipTap's commands (MIT, its text in their folder, since T-246).
The library patches it also named are gone (T-245, T-246).
