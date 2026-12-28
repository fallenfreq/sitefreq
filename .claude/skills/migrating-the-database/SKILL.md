---
name: migrating-the-database
description: Changes the database's schema - generates a migration from api/src/schemas (or a site's server/schemas, as test-site's), reads it and applies it locally. A platform migration reaches live only when a site is updated to the version that has it, from the site's repo, with the owner's go-ahead. Use for any change to a schemas folder or migrations folder.
when_to_use: Requests like "add a column", "apply the migrations", "push the migration to live".
---

The rules and the live procedure are `docs/database.md`, "Migrations", "Applying a migration on
live". Claude's part:

1. **Generate** from the root: `pnpm migrate:api` for the platform's tables, or from `test-site/`,
   `pnpm migrate` for test-site's own (`docs/sites.md`, "Its tables"). Read the SQL against "Migrations" and finish
   it by hand where that says to.
2. **Try it on a copy** when it rebuilds a table or moves rows. Copy
   `test-site/.wrangler/state/v3/d1` to `<copy>/v3/d1` in the scratchpad; from `test-site/`,
   `pnpm exec sitefreq-migrations`, then
   `pnpm exec wrangler d1 migrations list DB --local --env dev --persist-to <copy>` must show only
   the new migration (a wrong path makes an empty database and lists them all). Apply it there
   (`pnpm exec wrangler d1 migrations apply DB --local --env dev --persist-to <copy>`, gathered already) and check every row it should keep is kept.
3. **Apply it locally:** restart `pnpm dev`, whose dev server applies the migrations as it starts
   (the checks' server does too), then the checks of the procedure's last step, from `test-site/`
   with `CLOUDFLARE_ENV=dev` (`pnpm exec sitefreq-check-themes local`).
4. **Live:** a site applies it once it's updated to the version that has it, from its own repo, by the
   procedure (Somefreq's README gives its commands). Before each command that changes live, show
   what it will change or delete, and run it only with the owner's go-ahead in chat: with it, auto
   mode ran the read-only checks (`d1 execute --remote`, `time-travel info`) and
   `pnpm migrate:push:live` (2026-12-21), so there's no need to ask for manual mode.
