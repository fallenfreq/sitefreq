---
id: T-183
name: 'Somefreq moves over on live'
epic: 'Split: safe setup and themes'
type: chore
state: done
priority:
created: 2026-12-15
completed: 2026-12-26
related: [T-159, T-166, T-177, T-178, T-181, T-190, T-224]
---

Somefreq's live database was set up by the reset seed, and has to move to the new model without
looking different or being reset. Apply the stage's migrations on live: every theme on in today's
order (T-177), Root's class (T-178), the setup record (T-181). Both themes' migrations go before
the push: the new code reads the list, and writes no stylesheet while an enabled theme has no
class, so every page would lose its styles. Compare live pages before and
after, in light, dark and pink. Ask the owner before each live step.

Once the push that stops reading it is live, drop the themes' `is_root` column (T-177): nothing
reads it after T-177, and it's a plain `DROP COLUMN`, so no tokens or rules go with it.

Every theme has a class after T-178, and the code refuses one without, but the column still
allows none. Requiring it in the database too rebuilds the themes table (SQLite can't add
`NOT NULL` to a column), so its tokens and rules would have to be kept aside and put back
(docs/database.md, "Migrations"). Owner to decide whether that's worth it.

## Overtaken

Live was set up fresh at T-166, and T-224's migration emptied the themes for the seed to load again,
so there was nothing to move in place. `is_root` went in T-190's migration. T-181 decided against a
setup record. A theme with no class is refused when it's added and can't be turned on
(`themeInstall.ts`, `enabledList.ts`), so the database's column stays as it is.
