---
id: T-253
name: 'The live theme check stops at a large table'
epic: 'Split: safe setup and themes'
type: bug
state: done
priority:
created: 2026-12-27
completed: 2026-12-27
related: [T-190, T-224]
---

`pnpm themes:check:live` reads each theme table whole through wrangler's output, and Node stops a
command whose output passes 1 MiB (`spawnSync`'s default `maxBuffer`). On 2026-12-27, after Root
2.135.2 was published, live's `theme_settings` came to 1.5 MB: the check stopped (exit 143) and printed
the cut-off JSON instead of a result. With the limit lifted, the same check said "nothing wrong".

The table grows with each release, so every site reaches this. The check's command runner
(`api/scripts/checkThemes.mjs`, `run`) takes all the output a table gives.

**Done (2026-12-27).** The check's command runner takes a command's output whole (`maxBuffer`), as it
reads each table whole: any fixed cap would only move the failure to a later release. The live check
then said "nothing wrong" with `theme_settings` at 1.5 MB.
