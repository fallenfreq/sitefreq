// sitefreq-check-themes local|live — the check of what the theme tables store
// (src/domain/storedCheck.ts) on a site's database: the one its wrangler.toml binds as DB, run
// from the site's folder. Only reads. Run after a migration that touched the design's tables (docs/database.md, "Applying a migration on live").
//
//   sitefreq-check-themes local   your local database
//   sitefreq-check-themes live    the live database
//
// Prints each fault and exits 1 on any.
import { getTableName } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { storedThemeFaults } from '../domain/storedCheck.js'
import { createMemoryD1 } from './d1Memory.js'
import { themeTables } from './themeTables.js'
import { commandTarget, copyTables } from './wrangler.js'

const target = commandTarget('sitefreq-check-themes')

// The theme tables (src/schemas/theme.ts), which hold all the check reads, copied into the
// platform's tables as its migrations leave them, where the check runs exactly as the tests run it.
// Only these are filled, so their keys to the rest point at nothing.
const copy = createMemoryD1()
await copyTables(
	target,
	copy,
	themeTables().map((table) => getTableName(table)),
)
const faults = await storedThemeFaults(drizzle(copy))

const where = target === 'local' ? 'Local' : 'Live'
if (faults.length === 0) {
	console.log(`${where} theme tables: nothing wrong.`)
} else {
	console.error(`${where} theme tables: ${faults.length} wrong.`)
	for (const fault of faults) console.error(`- ${fault}`)
	process.exit(1)
}
