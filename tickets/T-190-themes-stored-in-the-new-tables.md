---
id: T-190
name: 'Themes stored in the new tables'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-16
completed:
related: [T-179, T-180, T-185]
---

After T-179: it loads the theme files T-179 writes.

## Who it's for and the problem

T-185 settled how a theme is stored ("The tables"), but the database, the stylesheet generator
and the seed still use the old shape: one row per property, with selectors in the pseudo field.

## What it should do

- The migration to T-185's tables; `theme_tokens`, `class_rules` and `class_rule_classes` go.
  Re-check on live that no stored theme needs moving first (T-185's tables, "The move").
  The settings table's "exactly one target" `CHECK` is final in it (T-185's "Rebuilding
  `theme_settings`").
- The seed loads the platform's theme files into the new tables; its TypeScript theme data goes.
  Making that load all-or-nothing for any theme is T-180's. It writes values through the one
  function that writes a value and its read rows (T-185's "A stored value").
- The check of what the tables store (T-185's "Limits and checks the app holds": every number has
  its read row, each shape's key matches) runs in the API's tests and in the live migration's
  check step.
- The generator reads the new tables.
- A check proves the stylesheet is today's except for the new behaviours T-185's mapping lists,
  and the screen tests pass.
