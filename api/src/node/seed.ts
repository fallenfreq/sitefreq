// pnpm seed:local / pnpm seed:live — puts the design-system seed (src/domain/seed.ts) into a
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
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import type { SQLOutputValue } from 'node:sqlite'
import { z } from 'zod'
import { buildWarningMessage } from '../domain/buildWarningMessage.js'
import { seed } from '../domain/seed.js'
import { readSiteDesign } from '../domain/siteDesign.js'
import { cutIntoPieces, stylesheetHash } from '../domain/storedStylesheet.js'
import { buildStylesheet } from '../domain/stylesheetBuilder.js'
import { createMemoryD1 } from './d1Memory.js'
import { nameCopyTables, themeTables } from './themeTables.js'

const target = process.argv[2]
if (target !== 'local' && target !== 'live') {
	console.error("Usage: sitefreq-seed local|live, from the site's folder")
	process.exit(1)
}

const siteDir = process.cwd()
// The binding the platform's server reads (api/src/server/index.ts); wrangler takes it in place of
// the database's name.
const DATABASE = 'DB'
// One file per target: a local seed run while live waits at its question can't swap live's file.
const OUTPUT = join(siteDir, `.wrangler/seed-${target}.sql`)
// D1 refuses a statement over 100 KB; inserts are split well below that.
const MAX_STATEMENT_BYTES = 50_000

// Wrangler is the site's own, at the version it pins (a peer of this package), run by name: the
// site's scripts and `pnpm exec` put its installed tools on the path. Not npx, which may fetch
// another version, and refuses a site whose `devEngines` names another package manager.
// With `quiet`, the command's output is shown only if it fails.
function run(
	command: string,
	args: string[],
	{ quiet = false, ...options }: { quiet?: boolean } & SpawnSyncOptions = {},
) {
	const result = spawnSync(command, args, {
		cwd: siteDir,
		stdio: quiet ? 'pipe' : 'inherit',
		...options,
	})
	if (result.status !== 0) {
		// Output that was captured rather than shown says why (wrangler's --json errors go to stdout).
		for (const output of [result.stdout, result.stderr])
			if (output) process.stderr.write(output)
		if (result.error) console.error(result.error.message)
		process.exit(result.status ?? 1)
	}
	return result
}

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
const { css } = built
// Stored with the stylesheet: the editor's token list (T-201's "What's stored with the stylesheet"),
// and what it says about themes.
const enabledTokens = JSON.stringify(built.enabledTokens)
const publishedThemes = JSON.stringify(built.publishedThemes)

// A database's themes by name and version, as the seed's are listed and live's are asked for.
const THEMES_BY_VERSION = 'SELECT name, version FROM theme_releases ORDER BY name, version'
const themeVersions = z.array(z.object({ name: z.string(), version: z.string() }))
const named = (themes: unknown) =>
	themeVersions
		.parse(themes)
		.map(({ name, version }) => `${name} ${version}`)
		.join(', ')
const seeded = named(await rows(THEMES_BY_VERSION))

// What `wrangler d1 execute --json` prints: one answer a statement; the rows of the first.
function wranglerResults(output: string) {
	const [answer] = z.array(z.object({ results: z.array(z.unknown()) })).parse(JSON.parse(output))
	return answer?.results ?? []
}

// ─── SQL ─────────────────────────────────────────────────────────────────

type Row = Record<string, SQLOutputValue>

const quote = (value: SQLOutputValue | undefined) => {
	if (value === null || value === undefined) return 'NULL'
	if (typeof value === 'number' || typeof value === 'bigint') return String(value)
	return `'${String(value).replaceAll("'", "''")}'`
}

// Multi-row inserts, split by size.
function inserts(table: string, list: Row[], { verb = 'INSERT' } = {}) {
	const [first] = list
	if (!first) return []
	const names = Object.keys(first)
	const head = `${verb} INTO ${table} (${names.join(', ')}) VALUES\n`
	const statements: string[] = []
	let tuples: string[] = []
	let bytes = 0
	for (const row of list) {
		const tuple = `(${names.map((n) => quote(row[n])).join(', ')})`
		const size = Buffer.byteLength(tuple) + 2
		if (tuples.length > 0 && bytes + size > MAX_STATEMENT_BYTES) {
			statements.push(`${head}${tuples.join(',\n')};`)
			tuples = []
			bytes = 0
		}
		tuples.push(tuple)
		bytes += size
	}
	statements.push(`${head}${tuples.join(',\n')};`)
	return statements
}

// The theme tables the seed writes, from the schema (src/schemas/theme.ts): all but the names,
// which only migrations write. Each comes after the tables it points at.
const written = new Set<string>()
for (const name of await tableNames())
	if ((await rowCount(name)) !== migrated.get(name)) written.add(name)
const allThemeTables = themeTables()
const names = nameCopyTables(allThemeTables)
const seededTables = allThemeTables.filter((table) => !names.has(table))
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
	// A design save, so it updates the record first: a new version, made from the one the design
	// is at, by no tab. Tabs open on the old version are refused their next save.
	`UPDATE site_design SET made_from_version = version, version = version + 1, saved_from = NULL, stylesheet_stamp = NULL, stylesheet_hash = ${quote(await stylesheetHash(css))}, enabled_tokens = ${quote(enabledTokens)}, published_themes = ${quote(publishedThemes)}, stylesheet_warnings = '[]', build_stop = NULL;`,
	'DELETE FROM stylesheet_pieces;',
	...inserts(
		'stylesheet_pieces',
		cutIntoPieces(css).map((piece, position) => ({ position, css: piece })),
	),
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
	run('wrangler', ['d1', 'execute', DATABASE, '--local', '--file', OUTPUT], {
		quiet: true,
	})
	console.log(`Local database seeded: ${seeded}.`)
} else {
	const found = run(
		'wrangler',
		[
			'd1',
			'execute',
			DATABASE,
			'--remote',
			'--json',
			'--command',
			THEMES_BY_VERSION,
		],
		{ stdio: ['inherit', 'pipe', 'inherit'] },
	)
	const live = named(wranglerResults(found.stdout.toString()))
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
	run('wrangler', ['d1', 'execute', DATABASE, '--remote', '--file', OUTPUT, '--yes'])
	console.log(`\nLive database seeded: ${seeded}.`)
}
