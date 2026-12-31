// sitefreq-seed local|live — puts the design-system seed (src/domain/seed.ts) into a
// site's database: the one its wrangler.toml binds as DB, run from the site's folder. The seed
// runs here, in a throwaway database in memory, with all its checks; its rows then go out as one
// SQL file of a few statements. Run against D1 directly, the seed's thousands
// of single-row queries go over Cloudflare's limit for one request (1,000), so no request seeds.
//
//   sitefreq-seed local   your local database (the dev server needn't be running)
//   sitefreq-seed live    the live database, after saying what it replaces and asking
//
// The file replaces the themes and everything under them, writes the collapse thresholds it names,
// and stores the stylesheet built from them, through the design record (src/schemas/siteDesign.ts).
// The names a theme's rows point at are the migrations', which it leaves alone (T-206). Wrangler
// applies it in one go: a statement that fails leaves the database as it was (checked locally;
// wrangler says so for live), so a failed run can be retried.
import { getTableName } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { z } from 'zod'
import { buildWarningMessage } from '../domain/buildWarningMessage.js'
import { seed } from '../domain/seed.js'
import { readSiteDesign } from '../domain/siteDesign.js'
import { buildStylesheet } from '../domain/stylesheetBuilder.js'
import { createMemoryD1 } from './d1Memory.js'
import { inserts, stylesheetSaveSql } from './sqlFile.js'
import { siteThemeTables } from './themeTables.js'
import { commandTarget, d1Rows, DATABASE, wrangler } from './wrangler.js'

const target = commandTarget('sitefreq-seed')

// One file per target: a local seed run while live waits at its question can't swap live's file.
const OUTPUT = join(process.cwd(), `.wrangler/seed-${target}.sql`)

const d1 = createMemoryD1()
const rows = async (sql: string) => (await d1.prepare(sql).all()).results
const tableNames = async () =>
	z
		.array(z.object({ name: z.string() }))
		.parse(
			await rows(
				"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
			),
		)
		.map(({ name }) => name)
const rowCount = async (table: string) =>
	z
		.tuple([z.object({ n: z.number() })])
		.parse(await rows(`SELECT count(*) AS n FROM "${table}"`))[0].n

// The rows the migrations put in (the design record's), so only the seed's own are counted below.
const migrated = new Map<string, number>()
for (const name of await tableNames()) migrated.set(name, await rowCount(name))
await seed(drizzle(d1))
const built = buildStylesheet(await readSiteDesign(drizzle(d1)))
// The seed's themes are the platform's own: anything a build would warn about is a fault here.
if (built.warnings.list.length > 0) {
	for (const warning of built.warnings.list) console.error(buildWarningMessage(warning))
	if (built.warnings.more > 0) console.error(`And ${built.warnings.more} more`)
	console.error("The seed's themes don't build cleanly: nothing was seeded")
	process.exit(1)
}

// A database's themes by name and version, as the seed's are listed and live's are asked for.
const THEMES_BY_VERSION = 'SELECT name, version FROM theme_releases ORDER BY name, version'
const themeVersions = z.array(z.object({ name: z.string(), version: z.string() }))
const named = (themes: unknown) =>
	themeVersions
		.parse(themes)
		.map(({ name, version }) => `${name} ${version}`)
		.join(', ')
const seeded = named(await rows(THEMES_BY_VERSION))

// The theme tables the seed writes, from the schema (src/schemas/theme.ts): all but the names,
// which only migrations write. Each comes after the tables it points at.
const written = new Set<string>()
for (const name of await tableNames())
	if ((await rowCount(name)) !== migrated.get(name)) written.add(name)
const seededTables = siteThemeTables()
const themeTablesInOrder: string[] = []
const placeAfterWhatItPointsAt = (table: SQLiteTable) => {
	const name = getTableName(table)
	if (themeTablesInOrder.includes(name)) return
	for (const key of getTableConfig(table).foreignKeys) {
		const target = key.reference().foreignTable
		if (target !== table && seededTables.includes(target)) placeAfterWhatItPointsAt(target)
	}
	themeTablesInOrder.push(name)
}
for (const table of seededTables) placeAfterWhatItPointsAt(table)
const copied = themeTablesInOrder.filter((name) => written.has(name))
// The collapse thresholds it names, which aren't theme data. Any other table the seed writes
// would be silently missing.
const THRESHOLDS = 'collapse_thresholds'
for (const name of written)
	if (!copied.includes(name) && name !== THRESHOLDS)
		throw new Error(
			`The seed writes to ${name}, which the seed command (src/node/seed.ts) doesn't copy`,
		)

const themeRowInserts: string[] = []
for (const table of copied)
	themeRowInserts.push(...inserts(table, await rows(`SELECT * FROM ${table}`)))

const statements = [
	`-- The seed (${seeded}), generated by src/node/seed.ts from src/domain/seed.ts. Regenerated`,
	'-- on every run; edit the seed, not this file.',
	// A design save, whatever version the design is at, with no stamp: no release's code built it.
	...(await stylesheetSaveSql(built, { stamp: null, madeFromVersion: 'current' })),
	// The enabled list first, after what points at it: it keeps a release that's on from being
	// deleted. Themes cascade to their releases, and releases to their rows.
	'DELETE FROM mode_themes;',
	'DELETE FROM enabled_themes;',
	'DELETE FROM themes;',
	...themeRowInserts,
	// As the seed does: writes the thresholds it names, leaves any others.
	...inserts(THRESHOLDS, await rows(`SELECT * FROM ${THRESHOLDS}`), {
		verb: 'INSERT OR REPLACE',
	}),
]
mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, `${statements.join('\n')}\n`)

// ─── Apply ───────────────────────────────────────────────────────────────

if (target === 'local') {
	wrangler(['d1', 'execute', DATABASE, '--local', '--file', OUTPUT], { quiet: true })
	console.log(`Local database seeded: ${seeded}.`)
} else {
	const live = named(d1Rows('live', THEMES_BY_VERSION))
	console.log(
		live
			? `\nLive has ${live}. This replaces the whole live design with ${seeded}.`
			: `\nLive has no design yet. This adds ${seeded}.`,
	)
	// Input that ends without an answer (not run from a terminal) counts as no.
	const prompt = createInterface({ input: process.stdin, output: process.stdout })
	const answer = await new Promise<string>((resolve) => {
		prompt.question('Continue? (y/N) ').then(resolve, () => resolve(''))
		prompt.once('close', () => resolve(''))
	})
	prompt.close()
	if (answer.trim().toLowerCase() !== 'y') {
		console.log('Nothing changed.')
		process.exit(0)
	}
	wrangler(['d1', 'execute', DATABASE, '--remote', '--file', OUTPUT, '--yes'])
	console.log(`\nLive database seeded: ${seeded}.`)
}
