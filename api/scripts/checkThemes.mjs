#!/usr/bin/env -S node --no-warnings
// pnpm themes:check:local / pnpm themes:check:live — the check of what the theme tables store
// (src/domain/storedCheck.ts) on a site's database: the one its wrangler.toml binds as DB, run
// from the site's folder. Only reads. Run after a migration that touched the design's tables (docs/database.md, "Applying a migration on live").
//
//   sitefreq-check-themes local   your local database
//   sitefreq-check-themes live    the live database
//
// Prints each fault and exits 1 on any.
import { getTableName } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { spawnSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMemoryD1 } from './d1Memory.mjs'
import { themeTables } from './themeTables.mjs'

const target = process.argv[2]
if (target !== 'local' && target !== 'live') {
	console.error("Usage: sitefreq-check-themes local|live, from the site's folder")
	process.exit(1)
}

const apiDir = dirname(dirname(fileURLToPath(import.meta.url)))
const siteDir = process.cwd()
// The binding the platform's server reads (api/src/server/index.ts); wrangler takes it in place of
// the database's name.
const DATABASE = 'DB'

// The command's output is shown only if it fails. It's taken whole, however long: a table is
// read whole, and grows with each release (Node's default stops a command at 1 MiB of output).
function run(command, args, options = {}) {
	const result = spawnSync(command, args, {
		cwd: siteDir,
		stdio: 'pipe',
		maxBuffer: Infinity,
		...options,
	})
	if (result.status !== 0) {
		// Wrangler's errors may go to stdout.
		for (const output of [result.stdout, result.stderr])
			if (output) process.stderr.write(output)
		if (result.error) console.error(result.error.message)
		process.exit(result.status ?? 1)
	}
	return result.stdout.toString()
}

// The check is read from dist, so the api's output is made first, as its build and tests make it.
run('pnpm', ['run', 'compile'], { cwd: apiDir })
const { storedThemeFaults } = await import('../dist/domain/storedCheck.js')

// The theme tables (src/schemas/theme.ts), which hold all the check reads. Each is read whole with
// a plain SELECT and its rows copied as they are into a database in memory, where the check runs
// exactly as the tests run it. (Not D1's export: it locks the database while it runs, and needs
// write access.)
const TABLES = (await themeTables()).map((table) => getTableName(table))

const rows = (sql) =>
	JSON.parse(
		run('npx', [
			'wrangler',
			'd1',
			'execute',
			DATABASE,
			target === 'local' ? '--local' : '--remote',
			'--json',
			'--command',
			sql,
		]),
	)[0]?.results ?? []

// The platform's tables as its migrations leave them: the theme rows empty, the names filled, so a
// name copied again is kept once (OR IGNORE). Only these are filled, so their keys to the rest
// point at nothing.
const copy = createMemoryD1()
await copy.exec('PRAGMA foreign_keys = OFF')
for (const table of TABLES)
	for (const row of rows(`SELECT * FROM ${table}`)) {
		const columns = Object.keys(row)
		await copy
			.prepare(
				`INSERT OR IGNORE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
			)
			.bind(...Object.values(row))
			.run()
	}
const faults = await storedThemeFaults(drizzle(copy))

const where = target === 'local' ? 'Local' : 'Live'
if (faults.length === 0) {
	console.log(`${where} theme tables: nothing wrong.`)
} else {
	console.error(`${where} theme tables: ${faults.length} wrong.`)
	for (const fault of faults) console.error(`- ${fault}`)
	process.exit(1)
}
