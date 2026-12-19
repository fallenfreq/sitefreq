---
id: T-177
name: 'Which themes are on, and in what order'
epic: 'Split: safe setup and themes'
type: feature
state: done
priority:
created: 2026-12-15
completed: 2026-12-15
related: [T-159, T-178, T-180, T-183, T-201]
---

## Who it's for and the problem

Stage 2 of the platform split (T-159 holds the plan's text). Today every installed theme's CSS
is written, the main theme is the one flagged `is_root`, and the others follow by name, so
renaming a theme changes which wins a tie. A site owner can't install a theme without it being
on, or choose the order.

## What it should do

- Installed and on are separate: a list of the themes that are on, each with a position (0, 1,
  2…), its own table with a foreign key to the theme; one row per theme, positions unique. Off
  themes stay installed and write no CSS.
- A new order replaces the whole list in one write (one batch); repeated IDs, unknown IDs and an
  empty list are refused. A theme that's on can't be deleted.
- **Two themes that are on can't share a class; installed ones can** (owner, 2026-12-15). The
  class names the theme, the ID one exact release of it, so a new version of Dark keeps
  `theme-dark` and the owner swaps it for the old one in the list: pages and the dark switch
  don't change. Today's unique index on installed classes goes.
- The CSS and the editor read the list: position 0 is the main theme, the rest follow in order.
  The stylesheet's cache key includes the ordered IDs (today's ignores order: measured in the
  plan's checks). `is_root` stops deciding anything.
- An existing site (Somefreq) moves over in a migration: every installed theme on, in the order
  the CSS uses today (the flagged theme first, then by name), so nothing looks different. Keep
  the `is_root` column for now: the code running on live reads it until this is pushed, so it's
  dropped after (T-183). Dropping it doesn't rebuild the table: drizzle-kit writes a plain
  `DROP COLUMN`, as it has no foreign key (measured 2026-12-15). Migrations: the
  `migrating-the-database` skill.
- The list's write has no route yet: nothing on a screen changes it. When one comes, it is a
  publish: it goes through the design record, which refuses it if the design has changed since,
  and carries the stylesheet built from the new list (T-201's "How a design save is guarded").

The main theme keeps writing to the whole page here; its class is T-178.
