// From api/: pnpm test, which builds dist/ first.
import { FRAME_PAGE_ID, MAX_FRAME_BYTES } from '@sitefreq/shared/pageFrames'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import superjson from 'superjson'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { sitePages } from '../dist/schemas/page.js'
import { publishedPage } from '../dist/server/publishedPage.js'
import { readTestAddresses } from './appRoutes.mjs'
import { memoryKv } from './memoryKv.mjs'

// Page frames (T-300): a page that holds the block marking where a page goes, and what choosing,
// saving and deleting one may do.

const text = (words) => ({ type: 'paragraph', content: [{ type: 'text', text: words }] })
const place = { type: FRAME_PAGE_ID }
const doc = (...content) => JSON.stringify({ type: 'doc', content })

function site({ roles = ['admin'] } = {}) {
	const binding = createMemoryD1()
	const db = drizzle(binding)
	const { kv, waitUntil } = memoryKv()
	const context = {
		db,
		buildStamp: async () => '1797689406521',
		appAddresses: readTestAddresses,
		env: { DRAWINGS: kv },
		waitUntil,
		bodyContentFault: async () => null,
	}
	const as = (who) =>
		appRouter.createCaller({ ...context, session: { checkedUser: async () => who } })
	const caller = as({ roles })
	const create = (name, contentJson, extra = {}) =>
		caller.adminPages.create({
			name,
			contentJson,
			savedFrom: randomUUID(),
			newVersion: 1,
			...extra,
		})
	const save = (pageId, contentJson, version = 1) =>
		caller.adminPages.save({
			pageId,
			contentJson,
			version,
			newVersion: version + 1,
			savedFrom: randomUUID(),
		})
	const row = (pageId) => db.select().from(sitePages).where(eq(sitePages.pageId, pageId)).get()
	const read = async (slug) =>
		superjson.parse(
			await (
				await publishedPage(
					new Request(`https://example.com/page-content/${slug}`),
					{ DB: binding },
					// Its parts, as the server's dispatch splits them.
					slug.split('/'),
				)
			).text(),
		)
	return { caller, as, create, save, row, read }
}

test('every site starts with a frame, the default, at an address only admins can open', async () => {
	const { caller, read } = site()
	const { pageId, content } = await caller.publicPages.defaultFrame()
	const page = await caller.adminPages.getBySlug({ slug: 'main-frame' })
	assert.deepEqual(
		[page.pageId, page.name, page.isFrame, page.isDefaultFrame, page.published],
		[pageId, 'Main frame', true, true, false],
	)
	assert.equal(content.content.filter(({ type }) => type === FRAME_PAGE_ID).length, 1)
	assert.equal(await read('main-frame'), null)
	// A page to change as any other, but not to lose.
	await caller.adminPages.update({ pageId, name: 'Ours' })
	await assert.rejects(caller.adminPages.delete({ pageId }), { code: 'BAD_REQUEST' })
})

test('a page is a frame while its content holds the place for a page, by each save', async () => {
	const { create, save, row } = site()
	const { pageId } = await create('Wide', doc(text('Hello'), place))
	assert.equal((await row(pageId)).isFrame, true)
	await save(pageId, doc(text('Hello')))
	assert.equal((await row(pageId)).isFrame, false)
	// In a box, as in a column beside a sidebar.
	await save(pageId, doc({ type: 'div', content: [text('Beside'), place] }), 2)
	assert.equal((await row(pageId)).isFrame, true)
	// Written about, it's only words.
	const words = await create('About frames', doc(text(`"type":"${FRAME_PAGE_ID}"`)))
	assert.equal((await row(words.pageId)).isFrame, false)
})

test('a frame has one place for a page, and is at most so large', async () => {
	const { create, save, row } = site()
	const two = { code: 'BAD_REQUEST', message: /has 2 frame-page blocks/ }
	await assert.rejects(create('Twice', doc(place, place)), two)
	const { pageId } = await create('Wide', doc(place))
	await assert.rejects(save(pageId, doc(place, text('and'), place)), two)
	const large = 'a'.repeat(MAX_FRAME_BYTES)
	await assert.rejects(save(pageId, doc(place, text(large))), {
		code: 'BAD_REQUEST',
		message: /at most 100,000/,
	})
	assert.equal((await row(pageId)).version, 1)
	// A page that's no frame may be as large as ever.
	await create('Long', doc(text(large)))
})

test('a page is read with the frame it chose, and none for the default', async () => {
	const { caller, create, read } = site()
	const wide = await create('Wide', doc(text('Wide'), place))
	const main = await create('Main', doc(text('Main'), place))
	await caller.adminPages.setDefaultFrame({ pageId: main.pageId })
	const { pageId } = await create('About', doc(text('About')), { frameId: wide.pageId })
	await caller.adminPages.update({ pageId, published: true })
	const chosen = {
		pageId: wide.pageId,
		version: 1,
		content: JSON.parse(doc(text('Wide'), place)),
	}
	assert.deepEqual((await read('about')).frame, chosen)
	const admin = await caller.adminPages.getBySlug({ slug: 'about' })
	assert.deepEqual(admin.frame, chosen)
	assert.equal(admin.pageId, pageId, "the page's own columns, not its frame's")
	assert.equal(admin.contentJson, doc(text('About')))
	await caller.adminPages.setFrame({ pageId, frameId: null })
	assert.equal((await read('about')).frame, null)
	assert.equal((await caller.publicPages.defaultFrame()).pageId, main.pageId)
})

test('only a frame can be chosen or made the default, and not by a frame', async () => {
	const { caller, create, row } = site()
	const wide = await create('Wide', doc(place))
	const main = await create('Main', doc(place))
	const page = await create('About', doc(text('About')))
	const other = await create('Other', doc(text('Other')))
	const notAFrame = { code: 'BAD_REQUEST', message: "That page isn't a page frame" }
	const missing = { code: 'NOT_FOUND' }
	const { setFrame, setDefaultFrame } = caller.adminPages
	await assert.rejects(setFrame({ pageId: page.pageId, frameId: other.pageId }), notAFrame)
	await assert.rejects(setFrame({ pageId: page.pageId, frameId: 999 }), missing)
	await assert.rejects(setFrame({ pageId: 999, frameId: wide.pageId }), missing)
	await assert.rejects(setFrame({ pageId: main.pageId, frameId: wide.pageId }), {
		code: 'BAD_REQUEST',
		message: "A page frame can't be shown in another",
	})
	await assert.rejects(create('New', doc(text('New')), { frameId: other.pageId }), notAFrame)
	await setDefaultFrame({ pageId: main.pageId })
	await assert.rejects(setDefaultFrame({ pageId: page.pageId }), notAFrame)
	assert.equal((await row(main.pageId)).isDefaultFrame, true, 'the default stays')
	await setDefaultFrame({ pageId: wide.pageId })
	assert.equal((await row(main.pageId)).isDefaultFrame, false)
	assert.equal((await row(wide.pageId)).isDefaultFrame, true)
})

test('a frame pages use, or the default, stays one: neither saved without its place nor deleted', async () => {
	const { caller, create, save, row } = site()
	const wide = await create('Wide', doc(place))
	const users = []
	for (const name of ['A', 'B', 'C', 'D', 'E', 'F'])
		users.push(await create(name, doc(text(name)), { frameId: wide.pageId }))
	const inUse = {
		code: 'BAD_REQUEST',
		message:
			/^Pages use this page frame: “A”, “B”, “C”, “D”, “E” and 1 more\. Give them another/,
	}
	await assert.rejects(save(wide.pageId, doc(text('No place'))), inUse)
	await assert.rejects(caller.adminPages.delete({ pageId: wide.pageId }), inUse)
	assert.equal((await row(wide.pageId)).isFrame, true)
	// Saved with its place, it's saved as ever.
	await save(wide.pageId, doc(text('Wider'), place))
	for (const { pageId } of users) await caller.adminPages.setFrame({ pageId, frameId: null })

	await caller.adminPages.setDefaultFrame({ pageId: wide.pageId })
	const isDefault = { code: 'BAD_REQUEST', message: /^This is the default page frame/ }
	await assert.rejects(save(wide.pageId, doc(text('No place')), 2), isDefault)
	await assert.rejects(caller.adminPages.delete({ pageId: wide.pageId }), isDefault)
	// An old save of it is still told it's old.
	await assert.rejects(save(wide.pageId, doc(place), 1), { code: 'CONFLICT' })
	await caller.adminPages.setDefaultFrame({
		pageId: (await caller.adminPages.getBySlug({ slug: 'main-frame' })).pageId,
	})
	await caller.adminPages.delete({ pageId: wide.pageId })
	assert.equal(await row(wide.pageId), undefined)
})

test('a page made a frame lets go of the frame it was in', async () => {
	const { create, save, row } = site()
	const wide = await create('Wide', doc(place))
	const { pageId } = await create('About', doc(text('About')), { frameId: wide.pageId })
	await save(pageId, doc(text('About'), place))
	assert.equal((await row(pageId)).frameId, null)
})

test('only an admin chooses frames', async () => {
	const { as, create } = site()
	const { pageId } = await create('Wide', doc(place))
	for (const [who, code] of [
		[null, 'UNAUTHORIZED'],
		[{ roles: [] }, 'FORBIDDEN'],
	]) {
		const { adminPages } = as(who)
		await assert.rejects(adminPages.setFrame({ pageId, frameId: null }), { code })
		await assert.rejects(adminPages.setDefaultFrame({ pageId }), { code })
	}
})
