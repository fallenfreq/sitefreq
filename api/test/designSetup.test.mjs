// From api/: pnpm test, which builds dist/ first. A new site's design set up by the first admin to
// open it (T-181), through the calls their page makes: the fallback when its deploy couldn't
// (newSiteSetup.test.mjs).
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import superjson from 'superjson'
import { setCollapseThreshold } from '../dist/domain/collapseThresholds.js'
import { installPlatformThemes } from '../dist/domain/platformInstall.js'
import { PLATFORM_MODES } from '../dist/domain/platformReleases.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign, readStoredStylesheet } from '../dist/domain/siteDesign.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { sitePages } from '../dist/schemas/page.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { siteTags } from '../dist/schemas/tag.js'
import { root, storeFile } from './themeFiles.mjs'

const BUILD = '1797689406521'
const overTheWire = (value) => superjson.parse(superjson.stringify(value))

// A database with only its migrations, and the pages people open on it.
function newSite() {
	const d1 = createMemoryD1()
	const db = drizzle(d1)
	const callsOf = (roles, stamp = BUILD) =>
		appRouter.createCaller({
			db,
			session: {
				// Nobody signed in, with no roles given.
				checkedUser: async () => roles && { roles },
			},
			buildStamp: async () => stamp,
			dropCachedStylesheet: async () => undefined,
		}).siteDesign
	// An admin's tab, as designSetup.ts and stylesheetRebuild.ts run it, stopping before a step.
	const tab = (at = 1, calls = callsOf(['admin'])) => {
		const save = { savedFrom: `00000000-0000-4000-8000-00000000000${at}`, stamp: BUILD }
		const install = (stopBefore) => {
			let stored = 0
			return installPlatformThemes({
				installState: async (themeId) => overTheWire(await calls.installState({ themeId })),
				releaseRows: async (releaseIds) =>
					overTheWire(await calls.releaseRows({ releaseIds })),
				storeRelease: async (checked) => {
					if (stored++ === stopBefore) throw new Error('The tab closed')
					await calls.installTheme({ ...save, ...overTheWire(checked) })
				},
			})
		}
		const start = async (releaseIds) => {
			const { version } = await calls.rebuildInput()
			await calls.startDesign({
				...save,
				releaseIds,
				modes: PLATFORM_MODES,
				madeFromVersion: version,
			})
		}
		const build = async () => {
			const { state, version, input } = overTheWire(await calls.rebuildInput())
			assert.equal(state, 'due')
			await calls.storeStylesheet({
				...save,
				...buildStylesheet(input),
				madeFromVersion: version,
			})
		}
		const setUp = async () => {
			assert.equal((await calls.rebuildInput()).state, 'new')
			await start(await install())
			await build()
		}
		return { calls, install, start, build, setUp, save }
	}
	const count = (table) => d1.prepare(`SELECT count(*) AS n FROM ${table}`).first('n')
	return { d1, db, callsOf, tab, count }
}

const seededCss = async () => {
	const db = drizzle(createMemoryD1())
	await seed(db)
	return buildStylesheet(await readSiteDesign(db)).css
}

test('a new site is set up in one visit, as a seeded one is, and then there is nothing to do', async () => {
	const site = newSite()
	const { setUp, calls } = site.tab()
	await setUp()
	assert.equal((await readStoredStylesheet(site.db)).css, await seededCss())
	assert.deepEqual(await calls.rebuildInput(), {
		state: 'built',
		warnings: { list: [], more: 0 },
	})
	assert.equal(await site.count('theme_releases'), 2)
})

test('a setup that stopped anywhere is finished by the next visit, with nothing twice', async () => {
	const stops = [
		({ install }) => assert.rejects(install(0), /The tab closed/),
		({ install }) => assert.rejects(install(1), /The tab closed/),
		({ install }) => install(),
	]
	for (const stopped of stops) {
		const site = newSite()
		await stopped(site.tab(1))
		assert.equal((await site.tab(2).calls.rebuildInput()).state, 'new')
		await site.tab(2).setUp()
		assert.equal((await readStoredStylesheet(site.db)).css, await seededCss())
		assert.equal(await site.count('theme_releases'), 2)
	}
	// With the themes on and no stylesheet yet, only the build is left.
	const site = newSite()
	const first = site.tab(1)
	await first.start(await first.install())
	await site.tab(2).build()
	assert.equal((await readStoredStylesheet(site.db)).css, await seededCss())
})

test('of two tabs at once, one sets the site up and the other changes nothing', async () => {
	const site = newSite()
	const [one, two] = [site.tab(1), site.tab(2)]
	const { version } = await two.calls.rebuildInput()
	const releaseIds = await one.install()
	// The other installs what's there already, and starts from the version it read before.
	assert.deepEqual(await two.install(), releaseIds)
	await one.start(releaseIds)
	await assert.rejects(
		two.calls.startDesign({
			...two.save,
			releaseIds,
			modes: PLATFORM_MODES,
			madeFromVersion: version,
		}),
		{ code: 'CONFLICT' },
	)
	// Nor from the version it's at now.
	const at = await site.db.select().from(siteDesign).get()
	await assert.rejects(
		two.calls.startDesign({
			...two.save,
			releaseIds,
			modes: PLATFORM_MODES,
			madeFromVersion: at.version,
		}),
		{ code: 'CONFLICT', message: /already set up/ },
	)
	assert.equal(await site.count('enabled_themes'), 2)
})

test('two tabs setting up at the same moment leave one whole design between them', async () => {
	const site = newSite()
	const tabs = [site.tab(1), site.tab(2)]
	const ends = await Promise.allSettled(tabs.map(({ setUp }) => setUp()))
	for (const { status, reason } of ends)
		if (status === 'rejected') assert.equal(reason.code, 'CONFLICT', reason)
	// Whatever is left to do, the next visit does.
	const next = site.tab(3)
	const { state } = await next.calls.rebuildInput()
	if (state === 'new') await next.setUp()
	else if (state === 'due') await next.build()
	assert.equal((await readStoredStylesheet(site.db)).css, await seededCss())
	assert.equal(await site.count('theme_releases'), 2)
})

test('what a site has already stays: its pages, its tags, and its widths, which the stylesheet uses', async () => {
	const site = newSite()
	await site.db.insert(sitePages).values({ slug: 'home', name: 'Home', contentJson: '{}' })
	await site.db.insert(siteTags).values({ slug: 'news', name: 'News' })
	await setCollapseThreshold(site.db, 'sm', '41rem')
	await site.tab().setUp()
	// With the page frame every site starts with.
	assert.equal(await site.count('site_pages'), 2)
	assert.equal(await site.count('site_tags'), 1)
	// Not joined by the defaults, which are in another unit.
	const { results } = await site.d1.prepare('SELECT name, value FROM collapse_thresholds').all()
	assert.deepEqual(
		results.map(({ name, value }) => [name, value]),
		[['sm', '41rem']],
	)
	assert.match((await readStoredStylesheet(site.db)).css, /41rem/)
})

test('a site whose themes were all removed is set up again, its old stylesheet replaced', async () => {
	const site = newSite()
	await site.tab().setUp()
	// As a migration may leave it (T-224's), its stylesheet stored by this same release.
	await site.d1.exec('DELETE FROM mode_themes; DELETE FROM enabled_themes; DELETE FROM themes')
	await site.tab(2).setUp()
	assert.equal((await readStoredStylesheet(site.db)).css, await seededCss())
})

test('a new site is new though a build of it stopped, as each did before', async () => {
	const site = newSite()
	const { calls, save, setUp } = site.tab()
	await calls.storeBuildStop({ ...save, madeFromVersion: 1, kind: 'bug', why: 'No theme is on' })
	await setUp()
	assert.equal((await calls.rebuildInput()).state, 'built')
})

test("only an admin's page of this release sets a site up, and only with themes that fit", async () => {
	const site = newSite()
	const { install, calls, save } = site.tab()
	const [rootRelease, darkRelease] = await install()
	const { version: madeFromVersion } = await calls.rebuildInput()
	const start = {
		...save,
		releaseIds: [rootRelease, darkRelease],
		modes: PLATFORM_MODES,
		madeFromVersion,
	}
	await assert.rejects(site.callsOf([]).startDesign(start), { code: 'FORBIDDEN' })
	await assert.rejects(site.callsOf(null).startDesign(start), { code: 'UNAUTHORIZED' })
	await assert.rejects(calls.startDesign({ ...start, stamp: 'older' }), { code: 'CONFLICT' })
	await assert.rejects(calls.startDesign({ ...start, releaseIds: [darkRelease, rootRelease] }), {
		code: 'BAD_REQUEST',
		message: /Dark is built on Root, which must be on/,
	})
	assert.equal(await site.count('enabled_themes'), 0)
	await calls.startDesign(start)
	assert.equal(await site.count('enabled_themes'), 2)
})

test('a site that is set up never answers new, whatever else is installed', async () => {
	const db = drizzle(createMemoryD1())
	await seed(db)
	await storeFile(db, { ...root, version: '99.0.0' })
	const { siteDesign: calls } = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => BUILD,
		dropCachedStylesheet: async () => undefined,
	})
	assert.equal((await calls.rebuildInput()).state, 'due')
})
