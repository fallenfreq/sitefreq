---
id: T-297
name: 'Sitefreq on 0.x until it launches'
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-28
completed:
related: [T-161, T-204, T-206, T-224, T-252, T-274, T-295]
---

The owner (2026-12-28): Sitefreq should be on 0.x until it launches for people to use and is
stable. The packages and the spec restart at 0.1.0; 1.0.0 at launch. While on 0.x, a breaking change
raises the middle number, as npm's `^` already treats it. Themes' own versions (Root's 2.135.x) stay
as they are. The plan is reviewed by a separate agent before anything is built. Before T-161, which
installs the published platform.

Done already (2026-12-28): 4.2.0 (published by hand) and 4.2.1 (by the publish workflow, with
provenance) were taken off npm, all six packages, within npm's 72 hours. Each package now holds only
`0.0.0-stage`, a version npm made itself, probably as the trusted publishers were set, and `latest`
points to it; so no name was blocked for a day. Not yet checked: that the six trusted publishers are
still there (`npm trust list` asks for the two-factor approval), and that 0.1.0 publishes and
becomes `latest`. The numbers 4.2.0 and 4.2.1 can never be published again.

What relies on the version number, found by the T-274 session (read, not tried):

- A theme file's `engines` takes only 1.0.0 or later (`SITEFREQ_RANGE`, `api/src/domain/themeFile.ts`,
  and the published schema; T-206 settled that form). Root, Dark and Lilac say `>=4.0.0`.
- `LAST_CHANGE_FOR_THEMES` is 4.0.0, and the theme file formats' `since` values are compared with it
  (`themeFileFormats.ts`).
- Live's stored themes say `>=4.0.0` (`sitefreqRange`). On a 0.x platform `rollbackAdvice`
  (`stylesheetBuilder.ts`) warns they were made on a newer Sitefreq, though they're still drawn, and
  `checkThemeInstall` refuses a file made on a newer one. A theme release's contents never change
  under its version, so how live's rows are restated needs care.
- `nextRelease` (`releaseRecord.ts`) makes a breaking change a major; the release record
  (`api/last-release.json`) and its tests hold 4.x.
- The spec's version rule (`docs/design-system/changing-the-vocabulary.md`) and the record's
  `spec` are 4.x too.
