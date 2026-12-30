// From api/: pnpm test, which builds dist/ first.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import superjson from 'superjson'
import { pageServing } from '../dist/domain/drawings.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { publishedPage } from '../dist/server/publishedPage.js'
import { superjsonWithStoredJson } from '../dist/server/storedJson.js'
import { readTestAddresses } from './appRoutes.mjs'
import { memoryKv } from './memoryKv.mjs'

// A published page read with its content as stored (T-306): the splice, the page's own address, and
// the content a drawing is served with, kept in the drawing storage.

const BUILD = '1797689406521'
const THEMES = { on: ['theme-root'], light: 'theme-root', dark: 'theme-root' }
// Content with what a splice or a script element could trip on: quotes, `<`, and `$` patterns.
const content = (words) => ({
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [{ type: 'text', text: `${words} "quoted" </script> $& $' $\`` }],
		},
	],
})

async function site() {
	const binding = createMemoryD1()
	const db = drizzle(binding)
	const { kv, waitUntil } = memoryKv()
	const caller = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => BUILD,
		appAddresses: readTestAddresses,
		env: { DRAWINGS: kv },
		waitUntil,
		bodyContentFault: async () => null,
	})
	const page = async (name, words, published = true) => {
		const made = await caller.adminPages.create({
			name,
			contentJson: JSON.stringify(content(words)),
			savedFrom: randomUUID(),
			newVersion: 1,
		})
		if (published) await caller.adminPages.update({ pageId: made.pageId, published })
		return made
	}
	const ask = (address, method = 'GET') =>
		publishedPage(
			new Request(`https://example.com/page-content/${address}`, { method }),
			{
				DB: binding,
			},
			// Its parts, as the server's dispatch splits them.
			address.split('/'),
		)
	return { db, caller, kv, page, ask }
}

test('the splice puts the stored JSON where the placeholder was, read back as the value it is', () => {
	const stored = JSON.stringify(content('Hello'))
	const at = new Date('2026-12-29T12:00:00Z')
	const text = superjsonWithStoredJson((put) => ({ at, page: { placeholder: put(stored) } }))
	assert.deepEqual(superjson.parse(text), { at, page: { placeholder: content('Hello') } })
	// Copied in, not encoded again.
	assert.ok(text.includes(stored))
})

test('the splice refuses a value without the placeholder, or with it twice', () => {
	assert.throws(
		() => superjsonWithStoredJson((put) => ({ length: put('{}').length })),
		/exactly one place/,
	)
	assert.throws(
		() => superjsonWithStoredJson((put) => Array(2).fill(put('{}'))),
		/exactly one place/,
	)
})

test("a published page's address answers its details and its content as stored", async () => {
	const { caller, page, ask } = await site()
	await page('About', 'Hello')
	const answer = await ask('about')
	assert.equal(answer.status, 200)
	assert.equal(answer.headers.get('Content-Type'), 'application/json; charset=utf-8')
	assert.equal(answer.headers.get('Cache-Control'), 'no-cache')
	assert.equal(answer.headers.get('X-Content-Type-Options'), 'nosniff')
	const read = superjson.parse(await answer.text())
	const details = superjson.parse(
		superjson.stringify(await caller.publicPages.getBySlug({ slug: 'about' })),
	)
	assert.deepEqual(read, { ...details, content: content('Hello'), frame: null })
})

test('the address finds a page by the rule getBySlug reads by', async () => {
	const { page, ask } = await site()
	await page('Ελλάδα', 'Greek')
	for (const address of [
		'%CE%B5%CE%BB%CE%BB%CE%AC%CE%B4%CE%B1',
		'%CE%95%CE%9B%CE%9B%CE%86%CE%94%CE%91',
	]) {
		const answer = await ask(address)
		assert.equal(answer.status, 200, address)
		assert.deepEqual(superjson.parse(await answer.text()).content, content('Greek'))
	}
})

test("a page's slug of several parts is found by the address's parts", async () => {
	const { caller, page, ask } = await site()
	const made = await page('First steps', 'Guide')
	await caller.adminPages.update({ pageId: made.pageId, slug: 'guide/first-steps' })
	for (const address of ['guide/first-steps', 'Guide/First-Steps', 'guide/first%2Dsteps']) {
		const answer = await ask(address)
		assert.deepEqual(superjson.parse(await answer.text())?.content, content('Guide'), address)
	}
	for (const address of ['guide', 'guide/first-steps/', 'guide//first-steps'])
		assert.equal(superjson.parse(await (await ask(address)).text()), null, address)
})

test('an unpublished, missing or impossible page is none, not a fault, and a HEAD reads nothing', async () => {
	const { page, ask } = await site()
	await page('Draft', 'Not yet', false)
	await page('Shown', 'Here')
	for (const address of ['draft', 'nothing-here', '%E0%A4%A', 'about.html']) {
		const answer = await ask(address)
		assert.equal(answer.status, 200, address)
		assert.equal(superjson.parse(await answer.text()), null)
	}
	const head = await ask('shown', 'HEAD')
	assert.equal(head.status, 200)
	assert.equal(await head.text(), '')
	assert.equal((await ask('draft', 'HEAD')).status, 200)
	assert.equal((await ask('shown', 'POST')).status, 405)
})

test("a page's drawing is served with the content it was drawn from, and not once the content is saved again", async () => {
	const { db, caller, kv, page } = await site()
	// The stylesheet stored, saying these themes are on, as a design save.
	const { version } = await db.select({ version: siteDesign.version }).from(siteDesign).get()
	await db.update(siteDesign).set({
		version: version + 1,
		madeFromVersion: version,
		publishedThemes: JSON.stringify(THEMES),
	})
	const { pageId } = await page('About', 'Drawn')
	const read = await caller.publicPages.getBySlug({ slug: 'about' })
	await caller.drawings.storePage({
		stamp: BUILD,
		pageId,
		page: { version: read.version, slug: read.slug, name: read.name, imageUrl: read.imageUrl },
		publishedThemes: THEMES,
		siteDataFingerprint: 'site-data',
		// The default page frame, which every site starts with.
		frame: { pageId: 1, version: 1 },
		outcome: {
			kind: 'drawing',
			frame: '<main><!--sf-page--><!--/sf-page--></main>',
			part: '<p>Drawn</p>',
		},
	})
	const served = (await pageServing(db, 'about', BUILD)).drawing
	assert.ok(served)
	assert.equal(kv.values.get(served.partKey), '<p>Drawn</p>')
	// Safe for a script, and the same JSON.
	const kept = kv.values.get(served.contentKey)
	assert.ok(!kept.includes('<'))
	assert.deepEqual(JSON.parse(kept), content('Drawn'))

	await caller.adminPages.save({
		pageId,
		contentJson: JSON.stringify(content('Saved again')),
		version: 1,
		newVersion: 2,
		savedFrom: randomUUID(),
	})
	assert.equal((await pageServing(db, 'about', BUILD)).drawing, null)
})
