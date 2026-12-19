#!/usr/bin/env -S node --no-warnings
// pnpm seed:local / pnpm seed:live — puts the design-system seed (src/domain/seed.ts) into a
// site's database: the one its wrangler.toml binds as DB, run from the site's folder. The seed
// runs here, in a throwaway database in memory, with all its checks; its rows then go out as one
// SQL file of a few statements. Run against D1 directly, the seed's thousands
// of single-row queries go over Cloudflare's limit for one request (1,000), so no request seeds.
//
//   sitefreq-seed local   your local database (the dev server needn't be running)
//   sitefreq-seed live    the live database, after saying what it replaces and asking
//
// The file replaces the whole design (themes and everything under them, the class vocabulary, the
// lists a theme's rows name), writes the collapse thresholds it names, and stores the stylesheet
// built from them, through the design record (src/schemas/siteDesign.ts). Wrangler
// applies it in one go: a statement that fails leaves the database as it was (checked locally;
// wrangler says so for live), so a failed run can be retried.
import { drizzle } from 'drizzle-orm/d1'
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { createMemoryD1 } from './d1Memory.mjs'

const target = process.argv[2]
if (target !== 'local' && target !== 'live') {
	console.error("Usage: sitefreq-seed local|live, from the site's folder")
	process.exit(1)
}

const apiDir = dirname(dirname(fileURLToPath(import.meta.url)))
const siteDir = process.cwd()
// The binding the platform's server reads (api/src/server/index.ts); wrangler takes it in place of
// the database's name.
const DATABASE = 'DB'
// One file per target: a local seed run while live waits at its question can't swap live's file.
const OUTPUT = join(siteDir, `.wrangler/seed-${target}.sql`)
// D1 refuses a statement over 100 KB; inserts are split well below that.
const MAX_STATEMENT_BYTES = 50_000

// With `quiet`, the command's output is shown only if it fails.
function run(command, args, { quiet = false, ...options } = {}) {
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

// The seed is read from dist, so the api's output is made first, as its build and tests make it.
run('pnpm', ['run', 'compile'], { cwd: apiDir, quiet: true })
const { seed } = await import('../dist/domain/seed.js')
const { emitStylesheet } = await import('../dist/domain/generateCss.js')
const { readSiteDesign } = await import('../dist/domain/siteDesign.js')
const { enabledTokensOf } = await import('../dist/domain/themeTokens.js')
const { cutIntoPieces, stylesheetHash } = await import('../dist/domain/storedStylesheet.js')

const d1 = createMemoryD1()
const rows = async (sql) => (await d1.prepare(sql).all()).results
const TABLES = "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
const rowCount = async (table) => (await rows(`SELECT count(*) AS n FROM "${table}"`))[0].n

// The rows the migrations put in (the design record's), so only the seed's own are counted below.
const migrated = new Map()
for (const { name } of await rows(TABLES)) migrated.set(name, await rowCount(name))
await seed(drizzle(d1))
const design = await readSiteDesign(drizzle(d1))
const css = emitStylesheet(design)
// Stored with the stylesheet: the editor's token list (T-201's "What's stored with the stylesheet").
const enabledTokens = JSON.stringify(enabledTokensOf(design.themes))

// A database's themes by name and version, as the seed's are listed and live's are asked for.
const THEMES_BY_VERSION = 'SELECT name, version FROM themes ORDER BY name, version'
const named = (themes) => themes.map(({ name, version }) => `${name} ${version}`).join(', ')
const seeded = named(await rows(THEMES_BY_VERSION))

// ─── SQL ─────────────────────────────────────────────────────────────────

const quote = (value) => {
	if (value === null) return 'NULL'
	if (typeof value === 'number' || typeof value === 'bigint') return String(value)
	return `'${String(value).replaceAll("'", "''")}'`
}

// Multi-row inserts, split by size.
function inserts(table, list, { verb = 'INSERT' } = {}) {
	if (list.length === 0) return []
	const names = Object.keys(list[0])
	const head = `${verb} INTO ${table} (${names.join(', ')}) VALUES\n`
	const statements = []
	let tuples = []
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

const copied = [
	'themes',
	'enabled_themes',
	'class_vocabulary',
	'class_pseudo_classes',
	'theme_elements',
	'css_properties',
	'design_tokens',
	'spec_parts',
	'parts',
	'theme_rules',
	'theme_rule_classes',
	'theme_settings',
	'setting_part_reads',
	'setting_token_reads',
	'setting_spec_part_reads',
	'made_property_shapes',
	'collapse_thresholds',
]
// A table the seed writes but this file doesn't copy would be silently missing.
for (const { name } of await rows(TABLES))
	if ((await rowCount(name)) !== migrated.get(name) && !copied.includes(name))
		throw new Error(`The seed writes to ${name}, which scripts/seed.mjs doesn't copy`)

// A theme's rows, each table after what it points at; all after the lists and the vocabulary.
const themeRowInserts = []
for (const table of [
	'parts',
	'theme_rules',
	'theme_rule_classes',
	'theme_settings',
	'setting_part_reads',
	'setting_token_reads',
	'setting_spec_part_reads',
	'made_property_shapes',
])
	themeRowInserts.push(...inserts(table, await rows(`SELECT * FROM ${table}`)))

const statements = [
	`-- The seed (${seeded}), generated by scripts/seed.mjs from src/domain/seed.ts. Regenerated`,
	'-- on every run; edit the seed, not this file.',
	// A design save, so it updates the record first: a new version, made from the one the design
	// is at, by no tab. Tabs open on the old version are refused their next save.
	`UPDATE site_design SET made_from_version = version, version = version + 1, saved_from = NULL, stylesheet_stamp = NULL, stylesheet_hash = ${quote(await stylesheetHash(css))}, enabled_tokens = ${quote(enabledTokens)};`,
	'DELETE FROM stylesheet_pieces;',
	...inserts(
		'stylesheet_pieces',
		cutIntoPieces(css).map((piece, position) => ({ position, css: piece })),
	),
	// The enabled list first: it keeps an enabled theme from being deleted. Themes cascade to
	// their rows. The lists those rows named, and the vocabulary, stand alone once they're gone;
	// the vocabulary cascades to class_pseudo_classes.
	'DELETE FROM enabled_themes;',
	'DELETE FROM themes;',
	'DELETE FROM theme_elements;',
	'DELETE FROM css_properties;',
	'DELETE FROM design_tokens;',
	'DELETE FROM spec_parts;',
	'DELETE FROM class_vocabulary;',
	...inserts('themes', await rows('SELECT * FROM themes')),
	...inserts('enabled_themes', await rows('SELECT * FROM enabled_themes')),
	...inserts('class_vocabulary', await rows('SELECT * FROM class_vocabulary')),
	...inserts('class_pseudo_classes', await rows('SELECT * FROM class_pseudo_classes')),
	...inserts('theme_elements', await rows('SELECT * FROM theme_elements')),
	...inserts('css_properties', await rows('SELECT * FROM css_properties')),
	...inserts('design_tokens', await rows('SELECT * FROM design_tokens')),
	...inserts('spec_parts', await rows('SELECT * FROM spec_parts')),
	...themeRowInserts,
	// As the seed does: writes the thresholds it names, leaves any others.
	...inserts('collapse_thresholds', await rows('SELECT * FROM collapse_thresholds'), {
		verb: 'INSERT OR REPLACE',
	}),
]
mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, `${statements.join('\n')}\n`)

// ─── Apply ───────────────────────────────────────────────────────────────

if (target === 'local') {
	run('npx', ['wrangler', 'd1', 'execute', DATABASE, '--local', '--file', OUTPUT], {
		quiet: true,
	})
	console.log(`Local database seeded: ${seeded}.`)
} else {
	const found = run(
		'npx',
		[
			'wrangler',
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
	const live = named(JSON.parse(found.stdout.toString())[0]?.results ?? [])
	console.log(
		live
			? `\nLive has ${live}. This replaces the whole live design with ${seeded}.`
			: `\nLive has no design yet. This adds ${seeded}.`,
	)
	// Input that ends without an answer (not run from a terminal) counts as no.
	const prompt = createInterface({ input: process.stdin, output: process.stdout })
	const answer = await new Promise((resolve) => {
		prompt.question('Continue? (y/N) ').then(resolve, () => resolve(''))
		prompt.once('close', () => resolve(''))
	})
	prompt.close()
	if (answer.trim().toLowerCase() !== 'y') {
		console.log('Nothing changed.')
		process.exit(0)
	}
	run('npx', ['wrangler', 'd1', 'execute', DATABASE, '--remote', '--file', OUTPUT, '--yes'])
	console.log(`\nLive database seeded: ${seeded}.`)
}
