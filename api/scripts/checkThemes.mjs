#!/usr/bin/env -S node --no-warnings
// pnpm themes:check:local / pnpm themes:check:live — the check of what the theme tables store
// (src/domain/storedCheck.ts) on a site's database: the one its wrangler.toml binds as DB, run
// from the site's folder. Only reads. Run after a migration that touched the design's tables
// (docs/database.md, "Applying a migration on live").
//
//   sitefreq-check-themes local   your local database
//   sitefreq-check-themes live    the live database
//
// Prints each fault and exits 1 on any.
import { spawnSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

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

// The command's output, which is shown only if it fails.
function run(command, args, options = {}) {
	const result = spawnSync(command, args, { cwd: siteDir, stdio: 'pipe', ...options })
	if (result.status !== 0) {
		// Wrangler's --json errors go to stdout.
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

// One query per table, each only the columns the check reads, named as the check names them.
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

const readsOf = (table) => rows(`SELECT setting_id AS settingId, number FROM ${table}`)
const faults = storedThemeFaults({
	settings: rows('SELECT id, value FROM theme_settings'),
	partReads: readsOf('setting_part_reads'),
	tokenReads: readsOf('setting_token_reads'),
	specPartReads: readsOf('setting_spec_part_reads'),
	// SQL gives the focus flag as 0 or 1.
	rules: rows(
		`SELECT id, element, decoration, keyboard_focus AS keyboardFocus, relation,
		 shape_key AS shapeKey FROM theme_rules`,
	).map((rule) => ({ ...rule, keyboardFocus: rule.keyboardFocus === 1 })),
	ruleClasses: rows(
		'SELECT rule_id AS ruleId, worn_by AS wornBy, class_name AS className FROM theme_rule_classes',
	),
})

const where = target === 'local' ? 'Local' : 'Live'
if (faults.length === 0) {
	console.log(`${where} theme tables: nothing wrong.`)
} else {
	console.error(`${where} theme tables: ${faults.length} wrong.`)
	for (const fault of faults) console.error(`- ${fault}`)
	process.exit(1)
}
