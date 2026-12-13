---
name: migrating-the-database
description: Changes the database's schema - generates a migration from api/src/schemas (or Somefreq's somefreq/server/schemas), reads it, applies it locally, and on live with the owner's go-ahead. Use for any change to either schemas folder or migrations folder.
when_to_use: Requests like "add a column", "apply the migrations", "push the migration to live".
---

The rules and the live procedure are `docs/database.md`, "Migrations", "Applying a migration on
live". Claude's part:

1. **Generate** from the root: `pnpm migrate:api` for the platform's tables, or from `somefreq/`,
   `pnpm migrate` for Somefreq's own (`docs/sites.md`, "Its tables"). Read the SQL against "Migrations" and finish
   it by hand where that says to.
2. **Try it on a copy** when it rebuilds a table or moves rows. Copy
   `somefreq/.wrangler/state/v3/d1` to `<copy>/v3/d1` in the scratchpad; from `somefreq/`,
   `pnpm migrate:list:local --persist-to <copy>` (it gathers first) must show only the new
   migration (a wrong path makes an empty database and lists them all). Apply it there
   (`pnpm exec wrangler d1 migrations apply DB --local --persist-to <copy>`, gathered already) and check every row it should keep is kept.
3. **Apply it locally:** `pnpm migrate:push:local:api`, then the checks of the procedure's last
   step.
4. **Live:** the procedure, step by step. Auto mode lets only `migrations list --remote` through (not yet tried as `pnpm migrate:list`);
   the other checks (`d1 execute --remote`) and every change need manual mode, so ask the owner
   for it first. Before each command that changes live, show what it will change or delete, and
   run it only with their go-ahead.
