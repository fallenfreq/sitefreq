// From api/: pnpm test, which builds dist/ first: the calls are read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import superjson from 'superjson'
import { emitStylesheet } from '../dist/domain/generateCss.js'
import { seed } from '../dist/domain/seed.js'
import { readSiteDesign, readStoredStylesheet } from '../dist/domain/siteDesign.js'
import { MAX_STYLESHEET_BYTES } from '../dist/domain/storedStylesheet.js'
import { buildStylesheet } from '../dist/domain/stylesheetBuilder.js'
import { enabledTokensOf } from '../dist/domain/themeTokens.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { createMemoryD1 } from '../scripts/d1Memory.mjs'

// The rebuild after an update (T-201): an admin's page asks whether the stored stylesheet is this
// release's, builds it and its token list from the design it's sent, and sends them back to be
// stored.

const BUILD = '1797689406521'
const TAB = '00000000-0000-4000-8000-00000000000a'
// A stylesheet and its token list, as a page sends them.
const BUILT = {
	css: '.a {}',
	enabledTokens: [{ name: '--sf-spacing-xl', value: '3rem', kind: 'length' }],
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
	assert.equal(answer.upToDate, false)
	assert.equal(answer.buildStamp, BUILD)
	assert.equal(answer.version, (await record(db)).version)
	const design = await readSiteDesign(db)
	assert.deepEqual(buildStylesheet(answer.input), {
		css: emitStylesheet(design),
		enabledTokens: enabledTokensOf(design.themes),
	})
})

test('a stylesheet sent back is stored with its token list, stamped, and the cached copy forgotten', async () => {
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
	assert.deepEqual(dropped, ['dropped'])
	assert.deepEqual(await caller.rebuildInput(), { upToDate: true })
	// Every page's token list is the stored one, read with no theme.
	assert.deepEqual(await themes.listEnabledTokens(), BUILT.enabledTokens)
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
