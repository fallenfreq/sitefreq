---
name: migrating-the-database
description: Changes the database's schema - generates a migration from api/src/schemas (or a site's server/schemas, as test-site's), reads it, tries it on a copy and applies it locally. A platform migration reaches live when a site's deploy takes the release that has it. Use for any change to a schemas folder or migrations folder.
when_to_use: Requests like "add a column", "apply the migrations", "push the migration to live".
---

The rules, and what a deploy does with a migration, are `docs/database.md`, "Migrations", "Applying
a migration on live". Claude's part:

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
   (the checks' server does too), then, when it touched the design's tables, the check of what the
   theme tables store, from `test-site/` with `CLOUDFLARE_ENV=dev`
   (`pnpm exec sitefreq-check-themes local`).
4. **Its order:** one that takes away what the code still reads lands in a release after the code
   that stopped reading it ("Applying a migration on live", "One rule of order"). Say so in its
   commit when it's the second half.
5. **Live:** nothing by hand. A site's deploy applies it once the site takes the release that has it
   (on Somefreq, by itself after a release). Any command that writes to live, run for some other
   reason, needs the owner's go-ahead in chat first.
