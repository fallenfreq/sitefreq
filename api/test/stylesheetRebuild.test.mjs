// From api/: pnpm test, which builds dist/ first: the calls are read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import superjson from 'superjson'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign, readStoredStylesheet } from '../dist/domain/siteDesign.js'
import { MAX_STYLESHEET_BYTES } from '../dist/domain/storedStylesheet.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'

// The rebuild after an update (T-201): an admin's page asks whether the stored stylesheet is this
// release's, builds it and its token list from the design it's sent, and sends them back to be
// stored.

const BUILD = '1797689406521'
const TAB = '00000000-0000-4000-8000-00000000000a'
// A stylesheet, its token list and what it says about themes, as a page sends them.
const BUILT = {
	css: '.a {}',
	enabledTokens: [{ name: '--sf-spacing-xl', value: '3rem', kind: 'length' }],
	publishedThemes: { on: ['theme-root', 'theme-dark'], light: 'theme-root', dark: 'theme-dark' },
	warnings: {
		list: [
			{
				themeId: '00000000-0000-4000-8000-0000000000a1',
				theme: 'Trial',
				outcome: 'kept',
				severity: 'warning',
				cause: 'This release of Sitefreq has no unit furlong',
				pieces: ['the token --sf-text-xl'],
				more: 0,
			},
		],
		more: 0,
	},
}

// The seeded site, served by the build with the BUILD stamp, and its callers.
async function site({ roles = ['admin'] } = {}) {
	const db = drizzle(createMemoryD1())
	await seed(db)
	const dropped = []
	const caller = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles }) },
		buildStamp: async () => BUILD,
		dropCachedStylesheet: async () => void dropped.push('dropped'),
	})
	return { db, caller: caller.siteDesign, themes: caller.themes, dropped }
}

const record = (db) => db.select().from(siteDesign).get()
// What the page gets, as the call's answer crosses the network (tRPC's transformer).
const overTheWire = (answer) => superjson.parse(superjson.stringify(answer))

test('a design with no stylesheet from this build is sent to be built, and builds as the command does', async () => {
	const { db, caller } = await site()
	const answer = overTheWire(await caller.rebuildInput())
	assert.equal(answer.state, 'due')
	assert.equal(answer.buildStamp, BUILD)
	assert.equal(answer.version, (await record(db)).version)
	assert.deepEqual(buildStylesheet(answer.input), buildStylesheet(await readSiteDesign(db)))
})

test('a stylesheet sent back is stored with its token list and what it says about themes, stamped, and the cached copy forgotten', async () => {
	const { db, caller, themes, dropped } = await site()
	const { version } = await caller.rebuildInput()
	await caller.storeStylesheet({
		...BUILT,
		madeFromVersion: version,
		savedFrom: TAB,
		stamp: BUILD,
	})
	assert.equal((await readStoredStylesheet(db)).css, '.a {}')
	const after = await record(db)
	assert.equal(after.version, version + 1)
	assert.equal(after.stylesheetStamp, BUILD)
	assert.deepEqual(JSON.parse(after.publishedThemes), BUILT.publishedThemes)
	assert.deepEqual(dropped, ['dropped'])
	// The next admin page is told what the build warned about, with no design sent.
	assert.deepEqual(await caller.rebuildInput(), { state: 'built', warnings: BUILT.warnings })
	// Every page's token list is the stored one, read with no theme, each saying whether this
	// release deprecates it.
	assert.deepEqual(
		await themes.listEnabledTokens(),
		BUILT.enabledTokens.map((token) => ({ ...token, deprecated: false })),
	)
})

test('a token list stored by the release before reads, without a token this release has removed', async () => {
	const { db, themes } = await site()
	const gone = { name: '--sf-gone-1', value: '1rem', kind: 'length' }
	const { version } = await record(db)
	await db.update(siteDesign).set({
		madeFromVersion: version,
		version: version + 1,
		savedFrom: null,
		enabledTokens: JSON.stringify([...BUILT.enabledTokens, gone]),
	})
	assert.deepEqual(
		await themes.listEnabledTokens(),
		BUILT.enabledTokens.map((token) => ({ ...token, deprecated: false })),
	)
})

test('a stylesheet saying its light or dark theme is one that is off is refused, and nothing is stored', async () => {
	const { db, caller } = await site()
	const { version } = await caller.rebuildInput()
	const before = await readStoredStylesheet(db)
	for (const publishedThemes of [
		{ on: ['theme-root'], light: 'theme-dark' },
		{ on: ['theme-root'], light: 'theme-root', dark: 'theme-dark' },
	])
		await assert.rejects(
			caller.storeStylesheet({
				...BUILT,
				publishedThemes,
				madeFromVersion: version,
				savedFrom: TAB,
				stamp: BUILD,
			}),
			{ code: 'BAD_REQUEST' },
		)
	assert.deepEqual(await readStoredStylesheet(db), before)
})

test('a page from an older release is refused, and nothing is stored', async () => {
	const { db, caller } = await site()
	const { version } = await caller.rebuildInput()
	const before = await readStoredStylesheet(db)
	await assert.rejects(
		caller.storeStylesheet({
			...BUILT,
			madeFromVersion: version,
			savedFrom: TAB,
			stamp: 'older',
		}),
		{ code: 'CONFLICT', message: /older release/ },
	)
	assert.deepEqual(await readStoredStylesheet(db), before)
})

test('a design saved since it was read is refused, and nothing is stored', async () => {
	const { db, caller } = await site()
	const { version } = await caller.rebuildInput()
	const store = (savedFrom, css) =>
		caller.storeStylesheet({ ...BUILT, css, madeFromVersion: version, savedFrom, stamp: BUILD })
	// A second admin's page, read at the same version, stores first.
	await store('00000000-0000-4000-8000-00000000000b', '.first {}')
	const first = await readStoredStylesheet(db)
	await assert.rejects(store(TAB, '.second {}'), {
		code: 'CONFLICT',
		message: /saved somewhere else/,
	})
	assert.equal((await record(db)).version, version + 1)
	assert.deepEqual(await readStoredStylesheet(db), first)
})

test('a stylesheet over the limit is refused with its size', async () => {
	const { caller } = await site()
	const { version } = await caller.rebuildInput()
	await assert.rejects(
		caller.storeStylesheet({
			...BUILT,
			css: 'a'.repeat(MAX_STYLESHEET_BYTES + 1),
			madeFromVersion: version,
			savedFrom: TAB,
			stamp: BUILD,
		}),
		{ code: 'BAD_REQUEST', message: /1001 KB: at most 1000 KB/ },
	)
})

test('only admins may ask or store', async () => {
	const { caller } = await site({ roles: [] })
	await assert.rejects(caller.rebuildInput(), { code: 'FORBIDDEN' })
	await assert.rejects(
		caller.storeStylesheet({ ...BUILT, madeFromVersion: 1, savedFrom: TAB, stamp: BUILD }),
		{ code: 'FORBIDDEN' },
	)
})

test('a stopped build is stored, and answers why until the release or the design changes', async () => {
	const { db, caller } = await site()
	const { version } = await caller.rebuildInput()
	const before = await readStoredStylesheet(db)
	const stop = { kind: 'tooLarge', why: 'The stylesheet is 1001 KB' }
	await caller.storeBuildStop({ ...stop, madeFromVersion: version, savedFrom: TAB, stamp: BUILD })
	// No design is sent, and the stored stylesheet stays.
	assert.deepEqual(await caller.rebuildInput(), { state: 'stopped', stop })
	assert.deepEqual(await readStoredStylesheet(db), before)
	// Another release builds again.
	const other = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => 'another release',
		dropCachedStylesheet: async () => undefined,
	})
	assert.equal((await other.siteDesign.rebuildInput()).state, 'due')
	// So does any design save.
	const { version: stoppedAt } = await record(db)
	await db
		.update(siteDesign)
		.set({ madeFromVersion: stoppedAt, version: stoppedAt + 1, savedFrom: null })
	assert.equal((await caller.rebuildInput()).state, 'due')
})

test("another release's stop, in a form this one can't read, is no stop", async () => {
	const { db, caller } = await site()
	const { version } = await record(db)
	await db.update(siteDesign).set({
		madeFromVersion: version,
		version: version + 1,
		savedFrom: null,
		buildStop: JSON.stringify({ stamp: 'an older release', version: version + 1, reason: 'x' }),
	})
	assert.equal((await caller.rebuildInput()).state, 'due')
})

test('a stylesheet stored after a stop ends it', async () => {
	const { caller } = await site()
	const { version } = await caller.rebuildInput()
	const stop = { kind: 'bug', why: 'A bug in Sitefreq stopped it: please report it' }
	await caller.storeBuildStop({ ...stop, madeFromVersion: version, savedFrom: TAB, stamp: BUILD })
	await caller.storeStylesheet({
		...BUILT,
		madeFromVersion: version + 1,
		savedFrom: TAB,
		stamp: BUILD,
	})
	assert.deepEqual(await caller.rebuildInput(), { state: 'built', warnings: BUILT.warnings })
})
