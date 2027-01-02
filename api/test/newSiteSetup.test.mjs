// From api/: pnpm test, which builds dist/ first. A new site's design set up by its deploy's
// stylesheet step (T-361): its copy of the site's tables set up, and the file it stores.
import { getTableName } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COLLAPSE_THRESHOLDS } from '../dist/domain/collapseThresholdDefaults.js'
import { installPlatformThemes } from '../dist/domain/platformInstall.js'
import { PLATFORM_MODES } from '../dist/domain/platformReleases.js'
import { installCallsOf, seed } from '../dist/domain/seed.js'
import {
	DESIGN_MOVED_ON,
	readDesignForRebuild,
	readSiteDesign,
	readStoredStylesheet,
	startDesign,
} from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { setUpNewSite } from '../dist/node/newSiteSetup.js'
import { stylesheetSaveSql } from '../dist/node/sqlFile.js'
import { inInsertOrder, siteThemeTables } from '../dist/node/themeTables.js'
import { collapseThresholds } from '../dist/schemas/layout.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'

const BUILD = '1797689406521'
const designTables = inInsertOrder([...siteThemeTables(), collapseThresholds]).map((table) =>
	getTableName(table),
)

// A site's database with only its migrations; its foreign keys are on, as D1's are.
function newSite() {
	const d1 = createMemoryD1()
	const count = (table) => d1.prepare(`SELECT count(*) AS n FROM ${table}`).first('n')
	return { d1, db: drizzle(d1), count }
}

// The step as sitefreq-stylesheet takes it on a new site: the tables copied, the design set up in the
// copy, the stylesheet built, and the file to apply, as wrangler applies one: all or nothing.
async function deployFile(site) {
	const copy = createMemoryD1()
	await copy.exec('PRAGMA foreign_keys = OFF')
	for (const table of [getTableName(siteDesign), ...designTables])
		for (const row of (await site.d1.prepare(`SELECT * FROM ${table}`).all()).results) {
			const columns = Object.keys(row)
			await copy
				.prepare(
					`INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
				)
				.bind(...Object.values(row))
				.run()
		}
	const found = await readDesignForRebuild(drizzle(copy), BUILD)
	assert.equal(found.state, 'new')
	const { design, added, madeFromVersion } = await setUpNewSite(copy, {
		tables: designTables,
		version: found.version,
		stamp: BUILD,
	})
	const save = await stylesheetSaveSql(buildStylesheet(design.input), {
		stamp: BUILD,
		madeFromVersion,
	})
	const statements = [...save, ...added]
	return async () => {
		try {
			await site.d1.exec(`BEGIN;\n${statements.join('\n')}\nCOMMIT;`)
		} catch (error) {
			await site.d1.exec('ROLLBACK')
			throw error
		}
	}
}

const seededCss = async () => {
	const db = drizzle(createMemoryD1())
	await seed(db)
	return buildStylesheet(await readSiteDesign(db)).css
}

async function assertSetUp(site) {
	const seeded = await seededCss()
	assert.equal((await readStoredStylesheet(site.db)).css, seeded)
	// The rows stored build it too: the themes, the light and dark ones, the widths.
	assert.equal(buildStylesheet(await readSiteDesign(site.db)).css, seeded)
	assert.deepEqual(await readDesignForRebuild(site.db, BUILD), {
		state: 'built',
		warnings: { list: [], more: 0 },
	})
	assert.equal(await site.count('theme_releases'), 2)
	assert.equal(await site.count('enabled_themes'), 2)
	assert.equal(await site.count('collapse_thresholds'), COLLAPSE_THRESHOLDS.length)
	assert.deepEqual((await site.d1.prepare('PRAGMA foreign_key_check').all()).results, [])
}

test("a new site's deploy sets it up as a seeded one, and stores its stylesheet", async () => {
	const site = newSite()
	await (
		await deployFile(site)
	)()
	await assertSetUp(site)
})

test('a site whose list was emptied, its themes still installed, is set up with nothing twice', async () => {
	const site = newSite()
	await (
		await deployFile(site)
	)()
	// As a change to its database could.
	await site.d1.exec('DELETE FROM mode_themes; DELETE FROM enabled_themes;')
	await (
		await deployFile(site)
	)()
	await assertSetUp(site)
})

test('a site set up meanwhile by an admin refuses the file, which stores nothing', async () => {
	const site = newSite()
	const apply = await deployFile(site)
	// The admin's page's installs and the save that turns them on (designSetup.ts), in between.
	const releaseIds = await installPlatformThemes(installCallsOf(site.db))
	const { version } = await site.db.select().from(siteDesign).get()
	await startDesign(site.db, {
		releaseIds,
		modes: PLATFORM_MODES,
		madeFromVersion: version,
		savedFrom: '00000000-0000-4000-8000-000000000001',
	})
	const before = await site.db.select().from(siteDesign).get()
	await assert.rejects(apply(), (error) => error.message.includes(DESIGN_MOVED_ON))
	assert.deepEqual(await site.db.select().from(siteDesign).get(), before)
	assert.equal(await site.count('theme_releases'), 2)
	assert.equal(await readStoredStylesheet(site.db), null)
})
