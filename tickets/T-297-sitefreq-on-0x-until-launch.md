---
id: T-297
name: 'Sitefreq on 0.x until it launches'
epic: 'Split: a release to install'
type: chore
state: done
priority:
created: 2026-12-28
completed: 2026-12-28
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

**Live 2026-12-28 (fc8764e1).** Plan, its review and live's measured ranges:
`~/cfp-stack-parked/t297-plan.md`.

- The six packages and the spec are 0.1.0, and so is the last change for themes. Root, Dark and
  Lilac say `>=0.1.0`, their own versions as they were.
- Sitefreq's versions have a pattern of their own that takes 0.x (`engines`, the release record);
  a theme's own release still starts at 1.0.0 (T-204).
- On 0.x the release command raises one number less: a breaking change the middle number, anything
  else the last.
- A migration restates each stored release's range: one made on 4.0.0 or later says `>=0.1.0`, one
  made earlier `>=0.0.0` (still before the last change). Live has both kinds.

Going live, each on the owner's yes, in this order: no other release reaches main first (the publish
workflow would publish a 4.x version); `npm trust list` for the six; the branch's checks; the
migration on live (docs/database.md, "Applying a migration on live"), then the push to main; check
`latest` is 0.1.0 on npm with provenance; an admin opens /admin/themes and the stylesheet has no
"newer Sitefreq" finding. Between the migration and the deploy, a stylesheet rebuilt by the old code
says each theme's versions "can't be read"; the rebuild after the deploy clears it. Every 4.x
deployment reads the restated rows so, as warnings only: rolling the code back past this deploy
goes with the database's Time Travel bookmark from before the migration.

Accepted limit: a theme file from before the restart (`>=4.0.0`, as in an export made before it, or
in git's history) is refused as needing "Sitefreq 4.0 or later", though it was made on what is now
0.1.0.
Only the owner holds such files; the file's range is set to `>=0.1.0` by hand to install one.

Not built: a way to reach 1.0.0. At launch, a release states it; the command can't yet.

Went live 2026-12-28: the migration on live first (Time Travel bookmark
000000ab-00000000-0000514f-6fcf8684864810f02c69fc6150288c24), then main pushed after the branch's
checks and browser checks passed. The six packages are on npm at 0.1.0, `latest`, with provenance,
published by the workflow (the trusted publishers were still set). /admin/themes rebuilt the
stylesheet with no warnings, the same byte for byte as before; the live theme check is clean.
