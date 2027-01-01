// sitefreq-stylesheet local|live — stores the site's stylesheet for the build just made, so visitors
// get it without an admin's visit: run from the site's folder after the build, as a step of its deploy
// once the code is up (src/node/deploy/). Builds it as an admin's page does after an update (client/src/services/stylesheetRebuild.ts),
// but here, from a copy of the design in memory: a request never builds it (src/server/stylesheet.ts).
//
//   sitefreq-stylesheet local   your local database
//   sitefreq-stylesheet live    the live database (asks nothing: it runs in the host's build)
//
// Prints one line saying what it did. Exits 1 only for a site set up wrongly (no `[assets]
// directory`, no build's stamp). Anything else that keeps it from storing the stylesheet (the
// database out of reach, a build that stops) comes after the deploy has put the code up, so it isn't a
// failed deploy: it says why and exits 0, and the next admin to open the site rebuilds it, as before
// this command (and stores why, if the build stops).
import { STAMP_FILE } from '@sitefreq/shared/stamp'
import { getTableName } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import type { SpawnSyncReturns } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { unstable_readConfig } from 'wrangler'
import { DESIGN_MOVED_ON, readDesignForRebuild } from '../domain/siteDesign.js'
import { buildStylesheet } from '../domain/stylesheetBuilder.js'
import { collapseThresholds } from '../schemas/layout.js'
import { siteDesign } from '../schemas/siteDesign.js'
import { createMemoryD1 } from './d1Memory.js'
import { stylesheetSaveSql } from './sqlFile.js'
import { siteThemeTables } from './themeTables.js'
import { commandTarget, copyTables, DATABASE, targetFlag, tryWrangler } from './wrangler.js'

const target = commandTarget('sitefreq-stylesheet')
const where = target === 'local' ? 'Local' : 'Live'
function stop(message: string): never {
	console.error(message)
	process.exit(1)
}
const LEFT_TO_ADMINS =
	'so visitors keep the stylesheet before: the next admin to open the site rebuilds it'
function leave(why: string): never {
	console.warn(`${where} stylesheet not stored, ${LEFT_TO_ADMINS}. ${why}`)
	process.exit(0)
}
const unreachable = (result: SpawnSyncReturns<Buffer>): never =>
	leave(
		`Wrangler failed:\n${String(result.stdout)}${String(result.stderr)}${result.error?.message ?? ''}`,
	)

// ─── The build's stamp ───────────────────────────────────────────────────

// The stamp the build wrote among the files the Worker serves: wherever the site's Wrangler config
// puts them (`[assets] directory`, from the config's folder), as Wrangler reads it, an environment
// it's given (CLOUDFLARE_ENV) included, as the database commands below take it.
const config = unstable_readConfig({}, { hideWarnings: true })
const assets = config.assets?.directory
if (!config.configPath || !assets) stop("The site's Wrangler config names no `[assets] directory`")
const stampFile = join(resolve(dirname(config.configPath), assets), STAMP_FILE)
let stamp = ''
try {
	stamp = readFileSync(stampFile, 'utf8').trim()
} catch {
	// Below: no file is no stamp.
}
if (!stamp) stop(`No build's stamp in ${stampFile}: build the site first`)

// ─── The design ──────────────────────────────────────────────────────────

// The tables the rebuild reads (readDesignForRebuild), copied into the platform's tables as its
// migrations leave them; the names copy is already there. The design record first: a save landing
// while the rest are read makes them newer than its version, and storing is then refused.
const copy = createMemoryD1()
await copyTables(
	target,
	copy,
	[
		getTableName(siteDesign),
		...siteThemeTables().map((table) => getTableName(table)),
		getTableName(collapseThresholds),
	],
	unreachable,
)
const design = await readDesignForRebuild(drizzle(copy), stamp)
if (design.state === 'new') {
	console.log(`${where} site has no theme on yet: the first admin to open it sets up its design.`)
	process.exit(0)
}
if (design.state === 'built') {
	console.log(`${where} stylesheet is already this build's (${stamp}).`)
	process.exit(0)
}
// An admin's page of this build stopped on it before, and the design hasn't changed since.
if (design.state === 'stopped') leave(`An admin's page stopped building it: ${design.stop.why}`)

// ─── Building and storing it ─────────────────────────────────────────────

// As an admin's page stores it: built from the design at the version read, with what it warns about,
// which admins' pages show. A build that stops stores nothing here: the next admin's page of this
// build stops on it too, stores why and says so.
let sql: string[] = []
let warnings = 0
try {
	const built = buildStylesheet(design.input)
	warnings = built.warnings.list.length + built.warnings.more
	sql = await stylesheetSaveSql(built, { stamp, madeFromVersion: design.version })
} catch (error) {
	leave(`Its build stopped: ${error instanceof Error ? error.message : String(error)}`)
}
// One file per target, as the seed's: a local run can't swap live's file.
const file = join(process.cwd(), `.wrangler/stylesheet-${target}.sql`)
mkdirSync(dirname(file), { recursive: true })
writeFileSync(
	file,
	`-- The stylesheet for build ${stamp}, generated by sitefreq-stylesheet (src/node/stylesheet.ts).\n${sql.join('\n')}\n`,
)
const stored = tryWrangler(
	['d1', 'execute', DATABASE, targetFlag(target), '--file', file, '--yes'],
	{ quiet: true },
)
if (stored.status !== 0) {
	// An admin saved the design since it was read, so the design record's trigger refused the file
	// and nothing was stored. A save that changes what the stylesheet is built from stored one with
	// it, built by the admin's page; any other (a theme that's off installed or deleted) left the
	// stored one. Either way, a stylesheet that isn't this build's is rebuilt by the next page of
	// this build an admin opens, as before this command, and an admin is on the site now. Not tried
	// again: that's the fallback, and the deploy hasn't failed.
	if (`${stored.stdout}${stored.stderr}`.includes(DESIGN_MOVED_ON)) {
		console.log(
			`${where} design was saved while its stylesheet was being built, so nothing was stored: if the stylesheet isn't this build's, the next admin to open the site rebuilds it.`,
		)
		process.exit(0)
	}
	unreachable(stored)
}
// Cloudflare's cached copies expire within a minute (src/server/stylesheet.ts).
console.log(
	`${where} stylesheet stored for build ${stamp}, from the design's version ${design.version}${warnings > 0 ? `, with ${warnings} warning${warnings === 1 ? '' : 's'} admins are shown` : ''}.`,
)
