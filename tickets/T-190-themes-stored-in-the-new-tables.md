---
id: T-190
name: 'Themes stored in the new tables'
epic: 'Split: safe setup and themes'
type: feature
state: started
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

- Two migrations, as one that drops what the running code reads waits for the push that stops
  reading it (`docs/database.md`, "Applying a migration on live"). The first adds T-185's tables
  beside the old ones (done, `…_theme_tables`); the settings table's "exactly one target"
  `CHECK` is final in it (T-185's "Rebuilding `theme_settings`"). The second, after that push,
  drops `theme_tokens`, `class_rules`, `class_rule_classes`, `themes.is_root` and
  `class_vocabulary.pseudo`. Live was re-checked on 2026-12-16 (read only): only the seeded Root,
  Dark and Pink, unchanged since the seed, so nothing needs moving.
- Pink isn't carried over: it goes when the seed loads files, and a proper pastel theme replaces
  it later (owner, 2026-12-16).
- The seed loads the platform's theme files into the new tables; its TypeScript theme data goes.
  Making that load all-or-nothing for any theme is T-180's. It writes values through the one
  function that writes a value and its read rows (T-185's "A stored value").
- The check of what the tables store (T-185's "Limits and checks the app holds": every number has
  its read row, each shape's key matches) runs in the API's tests and in the live migration's
  check step (written, `pnpm themes:check:live`).
- The generator reads the new tables.
- A check proves the stylesheet is today's except for the new behaviours T-185's mapping lists,
  and the screen tests pass.

## Progress (2026-12-17)

Done: the seed loads Root and Dark from their files into the new tables beside today's data
(which stays until the generator reads the new tables); the lists the tables point at; the one
value writer and reader; the shape key; the stored check. Today's stylesheet is saved for the
comparison outside the repo (~/cfp-stack-parked/t190-baseline/). The seed has no version of its own
any more: each theme's is its file's (owner). Next: a written plan for the generator, reviewed
before code (owner). Agreed for it: colour tokens stay bare "r g b" here, whole colours a ticket
of their own after; the look is proved by comparing every element's computed style on the test
pages, old stylesheet against new, against T-185's new behaviours.

The generator's plan (next) covers how T-185's design becomes CSS, none of which is settled
yet: each part's custom property (registered, its default written at each read, `inherit` on a
decoration, passed-down parts unset where a theme starts); formula parts declared on each shape
that reads them; "first that's set"; made properties written on their shapes; theme-wide values;
`position` for a box whose decoration is placed against it; whole shadow tokens and their roles;
layers and the fixed rule order; values written as CSS from the file's form (read back through
the one reader). Pink goes with today's data once the stylesheet reads the files (step 8, an
agent), with the second migration after that push.
