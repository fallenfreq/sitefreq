// From api/: pnpm test, which builds dist/ first: the calls are read from it.
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import { STARTING_SITE_DATA } from '@sitefreq/shared/siteData'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import superjson from 'superjson'
import { collectionFingerprint } from '../dist/domain/collectionFingerprint.js'
import {
	cutDrawing,
	joinDrawing,
	MAX_DRAWING_BYTES,
	PAGE_END_MARK,
	PAGE_START_MARK,
} from '../dist/domain/drawingCut.js'
import { contentKey } from '../dist/domain/drawingKeys.js'
import { siteDataFingerprint } from '../dist/domain/siteData/siteData.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import {
	collectionDrawings,
	pageDrawingRefusals,
	pageDrawings,
	siteFrames,
} from '../dist/schemas/drawing.js'
import { siteDesign } from '../dist/schemas/siteDesign.js'
import { readTestAddresses } from './appRoutes.mjs'
import { memoryKv } from './memoryKv.mjs'

// Pages and collections drawn ahead of time in an admin's browser (T-279): the cut, what's listed
// as not current, and storing an outcome, its pieces in the drawing storage (T-306). Body content is
// checked with Workers' HTML reader, which Node doesn't have: bodyContent.test.mjs checks it on
// wrangler's Worker; here the context's check is given.

const BUILD = '1797689406521'
const THEMES = { on: ['theme-root', 'theme-dark'], light: 'theme-root', dark: 'theme-dark' }
const start = `<!--${PAGE_START_MARK}-->`
const end = `<!--${PAGE_END_MARK}-->`
// A new site's title and menu.
const SITE_DATA = await siteDataFingerprint({ json: JSON.stringify(STARTING_SITE_DATA) })
// The page frame every site starts with, the default (T-300).
const MAIN_FRAME = { pageId: 1, version: 1 }
const drawing = (frameWords, part) => ({
	kind: 'drawing',
	frame: `<nav>${frameWords}</nav><main>${start}${end}</main>`,
	part,
})
const contentJson = JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] })
// The stylesheet stored, saying these themes are on (or nothing of them), as a design save.
async function storeThemes(db, themes) {
	const { version } = await db.select({ version: siteDesign.version }).from(siteDesign).get()
	await db.update(siteDesign).set({
		version: version + 1,
		madeFromVersion: version,
		publishedThemes: themes === null ? null : JSON.stringify(themes),
	})
}
// What the page gets, as the call's answer crosses the network (tRPC's transformer).
const overTheWire = (answer) => superjson.parse(superjson.stringify(answer))

// A site with its themes known and its drawing storage, served by the build with the BUILD stamp, and
// an admin's calls.
async function site({ stamp = BUILD, fault = null, storage = true } = {}) {
	const db = drizzle(createMemoryD1())
	await storeThemes(db, THEMES)
	// What the body content check was given.
	const checked = []
	const { kv, waitUntil, settled } = memoryKv()
	const caller = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => stamp,
		appAddresses: readTestAddresses,
		env: storage ? { DRAWINGS: kv } : {},
		waitUntil,
		bodyContentFault: async (html) => {
			checked.push(html)
			return fault
		},
	})
	const page = async (name, published = true) => {
		const made = await caller.adminPages.create({
			name,
			contentJson,
			savedFrom: randomUUID(),
			newVersion: 1,
		})
		if (published) await caller.adminPages.update({ pageId: made.pageId, published })
		return made
	}
	// A page's inputs as the realm read them: its public read.
	const readPage = async (slug) => {
		const read = overTheWire(await caller.publicPages.getBySlug({ slug }))
		return {
			pageId: read.pageId,
			page: {
				version: read.version,
				slug: read.slug,
				name: read.name,
				imageUrl: read.imageUrl,
			},
		}
	}
	const readCollection = async (slug) =>
		collectionFingerprint(
			overTheWire({
				collection: await caller.publicTags.getBySlug({ slug }),
				collectionPages: await caller.publicPages.listByCollection({
					collectionSlug: slug,
				}),
			}),
		)
	const storePage = async (slug, outcome, extra = {}) =>
		caller.drawings.storePage({
			stamp: BUILD,
			...(await readPage(slug)),
			publishedThemes: THEMES,
			siteDataFingerprint: SITE_DATA,
			frame: MAIN_FRAME,
			outcome,
			...extra,
		})
	const notCurrent = async () => overTheWire(await caller.drawings.notCurrent())
	const listed = async () => {
		const answer = await notCurrent()
		return {
			pages: answer.pages.map(({ slug }) => slug).sort(),
			collections: answer.collections.map(({ slug }) => slug).sort(),
		}
	}
	return {
		db,
		caller,
		kv,
		settled,
		page,
		readPage,
		readCollection,
		storePage,
		notCurrent,
		listed,
		checked,
	}
}

const changed = {
	code: 'CONFLICT',
	message: 'It changed while it was drawn: it will be drawn again',
}

// ─── The cut ─────────────────────────────────────────────────────────────

test('a drawing is cut at its marks, and the join gives it back exactly', () => {
	const html = `<div><nav>Home</nav><main>${start}<p>Words $&amp; $& $1</p>${end}</main></div>`
	const cut = cutDrawing(html)
	assert.deepEqual(cut, {
		frame: `<div><nav>Home</nav><main>${start}${end}</main></div>`,
		part: '<p>Words $&amp; $& $1</p>',
	})
	assert.equal(joinDrawing(cut), html)
	assert.equal(joinDrawing(cutDrawing(`${start}${end}`)), `${start}${end}`)
})

test('a drawing without exactly one start mark followed by one end mark is not cut', () => {
	for (const html of [
		'<p>no marks</p>',
		`${start}<p>no end</p>`,
		`<p>no start</p>${end}`,
		`${end}<p>the wrong way round</p>${start}`,
		`${start}${start}<p>two starts</p>${end}`,
		`${start}<p>two ends</p>${end}${end}`,
		`${start}<p>one</p>${end}${start}<p>two</p>${end}`,
	])
		assert.equal(cutDrawing(html), null, html)
})

// ─── What isn't current ──────────────────────────────────────────────────

test('published pages and collections with no outcome are listed, with the release and the themes', async () => {
	const { caller, page, notCurrent, listed } = await site()
	await page('About')
	await page('Draft', false)
	const news = await caller.adminTags.create({ name: 'News', published: true })
	await caller.adminTags.create({ name: 'Hidden' })
	const answer = await notCurrent()
	assert.equal(answer.releaseStamp, BUILD)
	assert.deepEqual(answer.publishedThemes, THEMES)
	assert.deepEqual(await listed(), { pages: ['about'], collections: ['news'] })
	assert.deepEqual(answer.collections, [{ tagId: news.tagId, slug: 'news' }])
})

test('nothing is listed while the stylesheet says nothing of the themes', async () => {
	const { caller, db, page, notCurrent } = await site()
	await page('About')
	await storeThemes(db, null)
	assert.deepEqual(await notCurrent(), {
		releaseStamp: BUILD,
		publishedThemes: null,
		siteData: JSON.stringify(STARTING_SITE_DATA),
		siteDataFingerprint: SITE_DATA,
		defaultFrame: await caller.publicPages.defaultFrame(),
		pages: [],
		collections: [],
	})
})

test("a page's outcome makes it current until what it was drawn from changes", async () => {
	const { db, caller, page, storePage, listed } = await site()
	const { pageId } = await page('About')
	assert.deepEqual(await storePage('about', drawing('Home', '<p>About</p>')), { kind: 'drawing' })
	assert.deepEqual((await listed()).pages, [])

	// Its content saved.
	await caller.adminPages.save({
		pageId,
		contentJson,
		version: 1,
		newVersion: 2,
		savedFrom: randomUUID(),
	})
	assert.deepEqual((await listed()).pages, ['about'])
	await storePage('about', drawing('Home', '<p>About</p>'))
	// Renamed, its address changed, its picture changed.
	for (const change of [
		{ name: 'About us' },
		{ slug: 'about-us' },
		{ imageUrl: 'https://example.com/a.jpg' },
	]) {
		await caller.adminPages.update({ pageId, ...change })
		const [slug] = (await listed()).pages
		assert.ok(slug, JSON.stringify(change))
		await storePage(slug, drawing('Home', '<p>About</p>'))
		assert.deepEqual((await listed()).pages, [])
	}
	// The themes on changed.
	await storeThemes(db, { ...THEMES, dark: undefined })
	assert.deepEqual((await listed()).pages, ['about-us'])
	await storeThemes(db, THEMES)
	assert.deepEqual((await listed()).pages, [])
	// Unpublished: nothing to draw.
	await caller.adminPages.update({ pageId, published: false })
	assert.deepEqual((await listed()).pages, [])
})

test('a new release lists everything again', async () => {
	const { db, page, storePage, listed } = await site()
	await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	const nextRelease = appRouter.createCaller({
		db,
		session: { checkedUser: async () => ({ roles: ['admin'] }) },
		buildStamp: async () => 'the next release',
		appAddresses: readTestAddresses,
		env: { DRAWINGS: memoryKv().kv },
	})
	assert.deepEqual((await listed()).pages, [])
	assert.deepEqual(
		(await nextRelease.drawings.notCurrent()).pages.map(({ slug }) => slug),
		['about'],
	)
})

test("a collection's outcome holds until its reads change: a page added, renamed or saved, or the collection renamed", async () => {
	const { caller, page, readCollection, listed } = await site()
	const { tagId } = await caller.adminTags.create({ name: 'News', published: true })
	const store = async (slug) =>
		caller.drawings.storeCollection({
			stamp: BUILD,
			tagId,
			fingerprint: await readCollection(slug),
			publishedThemes: THEMES,
			siteDataFingerprint: SITE_DATA,
			frame: MAIN_FRAME,
			outcome: drawing('Home', '<ul></ul>'),
		})
	await store('news')
	assert.deepEqual((await listed()).collections, [])

	const { pageId } = await page('First')
	await caller.adminPages.setTag({ pageId, tagId, tagged: true })
	assert.deepEqual((await listed()).collections, ['news'])
	await store('news')
	await caller.adminPages.update({ pageId, name: 'First renamed' })
	assert.deepEqual((await listed()).collections, ['news'])
	await store('news')
	await caller.adminTags.update({ tagId, name: 'Latest' })
	assert.deepEqual((await listed()).collections, ['news'])
	await store('news')
	assert.deepEqual((await listed()).collections, [])
})

test("the site's title or menu changed lists everything again, and what was drawn with the old still is", async () => {
	const { caller, page, storePage, notCurrent, listed } = await site()
	await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	assert.deepEqual((await listed()).pages, [])
	await caller.adminSiteData.save({
		id: 'siteTitle',
		value: '"Ada"',
		version: 0,
		newVersion: 1,
		savedFrom: randomUUID(),
	})
	assert.deepEqual((await listed()).pages, ['about'])
	await storePage('about', drawing('Home', '<p>About</p>'))
	assert.deepEqual((await listed()).pages, ['about'])
	const { siteData, siteDataFingerprint } = await notCurrent()
	assert.equal(JSON.parse(siteData).siteTitle, 'Ada')
	await storePage('about', drawing('Ada', '<p>About</p>'), { siteDataFingerprint })
	assert.deepEqual((await listed()).pages, [])
})

// A page holding the block that marks where a page goes is a frame (T-300).
const frameJson = (words) =>
	JSON.stringify({
		type: 'doc',
		content: [
			{ type: 'paragraph', content: [{ type: 'text', text: words }] },
			{ type: FRAME_PAGE_ID },
		],
	})

test('a page frame saved, chosen or made the default lists again only what is shown in it', async () => {
	const { caller, page, storePage, readCollection, notCurrent, listed } = await site()
	const { tagId } = await caller.adminTags.create({ name: 'News', published: true })
	const frame = async (name) =>
		caller.adminPages.create({
			name,
			contentJson: frameJson(name),
			savedFrom: randomUUID(),
			newVersion: 1,
		})
	const save = ({ pageId, version }, words) =>
		caller.adminPages.save({
			pageId,
			contentJson: frameJson(words),
			version,
			newVersion: version + 1,
			savedFrom: randomUUID(),
		})
	const plain = await page('Plain')
	const landing = await page('Landing')
	const wide = await frame('Wide')
	// Draws all that's listed, each in the frame it's in.
	const drawAll = async (chosen) => {
		const { pages, collections, defaultFrame } = await notCurrent()
		const version = (drawn) => drawn && { pageId: drawn.pageId, version: drawn.version }
		for (const { slug } of pages)
			await storePage(slug, drawing('Nav', '<p></p>'), {
				frame: version(slug === 'landing' && chosen ? chosen : defaultFrame),
			})
		for (const { slug } of collections)
			await caller.drawings.storeCollection({
				stamp: BUILD,
				tagId,
				fingerprint: await readCollection(slug),
				publishedThemes: THEMES,
				siteDataFingerprint: SITE_DATA,
				frame: version(defaultFrame),
				outcome: drawing('Nav', '<ul></ul>'),
			})
		assert.deepEqual(await listed(), { pages: [], collections: [] })
	}
	await drawAll()

	await caller.adminPages.setFrame({ pageId: landing.pageId, frameId: wide.pageId })
	assert.deepEqual(await listed(), { pages: ['landing'], collections: [] })
	await drawAll(wide)

	const { version } = await save(wide, 'Wider')
	assert.deepEqual(await listed(), { pages: ['landing'], collections: [] })
	// One drawn in the frame as it was still is.
	await storePage('landing', drawing('Nav', '<p></p>'), {
		frame: { pageId: wide.pageId, version: 1 },
	})
	assert.deepEqual((await listed()).pages, ['landing'])
	await drawAll({ pageId: wide.pageId, version })

	const main = await frame('Other')
	await caller.adminPages.setDefaultFrame({ pageId: main.pageId })
	assert.deepEqual(await listed(), { pages: ['plain'], collections: ['news'] })
	assert.deepEqual((await notCurrent()).defaultFrame, {
		pageId: main.pageId,
		version: 1,
		content: JSON.parse(frameJson('Other')),
	})
	await drawAll({ pageId: wide.pageId, version })
	await save(main, 'Main again')
	assert.deepEqual(await listed(), { pages: ['plain'], collections: ['news'] })
	await drawAll({ pageId: wide.pageId, version })

	// Back to the one before, at the version it was drawn in first.
	await caller.adminPages.setDefaultFrame(MAIN_FRAME)
	assert.deepEqual(await listed(), { pages: ['plain'], collections: ['news'] })
	assert.equal((await caller.adminPages.getBySlug({ slug: 'plain' })).pageId, plain.pageId)
})

// ─── Storing ─────────────────────────────────────────────────────────────

test('a store from a page that changed, or with themes no longer on, is refused and stores nothing', async () => {
	const { db, caller, page, readPage, storePage } = await site()
	const { pageId } = await page('About')
	const read = await readPage('about')
	await caller.adminPages.update({ pageId, name: 'About us' })
	await assert.rejects(
		caller.drawings.storePage({
			stamp: BUILD,
			...read,
			publishedThemes: THEMES,
			siteDataFingerprint: SITE_DATA,
			frame: MAIN_FRAME,
			outcome: drawing('Home', '<p>About</p>'),
		}),
		changed,
	)
	await assert.rejects(
		storePage('about', drawing('Home', '<p>About</p>'), {
			publishedThemes: { on: ['theme-root'], light: 'theme-root' },
		}),
		changed,
	)
	const renamed = await readPage('about')
	await caller.adminPages.update({ pageId, published: false })
	await assert.rejects(
		caller.drawings.storePage({
			stamp: BUILD,
			...renamed,
			publishedThemes: THEMES,
			siteDataFingerprint: SITE_DATA,
			frame: MAIN_FRAME,
			outcome: drawing('Home', '<p>About</p>'),
		}),
		changed,
	)
	assert.deepEqual(await db.select().from(pageDrawings), [])
	assert.deepEqual(await db.select().from(siteFrames), [])
})

test('a store from a page of another release is refused', async () => {
	const { page, storePage } = await site()
	await page('About')
	await assert.rejects(storePage('about', drawing('Home', '<p>About</p>'), { stamp: 'older' }), {
		code: 'CONFLICT',
		message: 'This page is from an older release of the site: reload it',
	})
})

test('a frame is stored once for every drawing that has it, and goes when none does', async () => {
	const { db, caller, page, storePage } = await site()
	await page('One')
	await page('Two')
	await storePage('one', drawing('Home', '<p>One</p>'))
	await storePage('two', drawing('Home', '<p>Two</p>'))
	const frames = await db.select().from(siteFrames)
	assert.equal(frames.length, 1)
	assert.equal(frames[0].html, drawing('Home', '').frame)
	assert.match(frames[0].frameKey, /^[0-9a-f]{64}$/)

	// One redrawn with another frame: both are kept while used.
	await caller.adminPages.update({
		pageId: (await db.select().from(pageDrawings).get()).pageId,
		name: 'One more',
	})
	await storePage('one', drawing('Other', '<p>One</p>'))
	assert.equal((await db.select().from(siteFrames)).length, 2)
	// Both in the other: the first goes.
	await storePage('two', drawing('Other', '<p>Two</p>'))
	assert.deepEqual(
		(await db.select({ html: siteFrames.html }).from(siteFrames)).map(({ html }) => html),
		[drawing('Other', '').frame],
	)
})

test('an outcome takes the place of the other kind', async () => {
	const { db, kv, settled, page, storePage, listed } = await site()
	await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	const { partKey } = await db.select().from(pageDrawings).get()
	const refusal = {
		kind: 'refusal',
		reason: 'cannot-draw',
		why: 'Its “Note” block isn’t what the block takes',
	}
	assert.deepEqual(await storePage('about', refusal), refusal)
	assert.deepEqual(await db.select().from(pageDrawings), [])
	assert.deepEqual(await db.select().from(siteFrames), [])
	await settled()
	assert.equal(kv.values.has(partKey), false)
	assert.deepEqual(
		(await db.select().from(pageDrawingRefusals)).map(({ reason, why }) => ({ reason, why })),
		[{ reason: 'cannot-draw', why: refusal.why }],
	)
	assert.deepEqual((await listed()).pages, [])
	await storePage('about', drawing('Home', '<p>About</p>'))
	assert.deepEqual(await db.select().from(pageDrawingRefusals), [])
	assert.equal((await db.select().from(pageDrawings)).length, 1)
})

test('a drawing is checked as it is served, joined, and one that is not body content only is stored as why there is none', async (t) => {
	const logged = t.mock.method(console, 'error', () => undefined)
	const { db, kv, page, storePage, checked } = await site({
		fault: { kind: 'metadata-content', element: 'script' },
	})
	await page('About')
	const drawn = drawing('Home', '<p>About</p>')
	assert.deepEqual(await storePage('about', drawn), {
		kind: 'refusal',
		reason: 'metadata-content',
		why: "It holds a <script> element, which belongs in a page's head",
	})
	assert.deepEqual(checked, [joinDrawing(drawn)])
	// The code that drew it needs fixing, so it's logged too.
	assert.deepEqual(
		logged.mock.calls.map(({ arguments: line }) => line),
		[
			[
				"The page about couldn't be drawn for visitors:",
				"It holds a <script> element, which belongs in a page's head",
			],
		],
	)
	assert.deepEqual(await db.select().from(pageDrawings), [])
	assert.deepEqual(await db.select().from(siteFrames), [])
	assert.deepEqual([...kv.values.keys()], [])
})

test('a drawing that leaves something open at its end is stored as why there is none', async (t) => {
	const logged = t.mock.method(console, 'error', () => undefined)
	const { db, page, storePage } = await site({ fault: { kind: 'open-at-end' } })
	await page('About')
	const stored = await storePage('about', drawing('Home', '<p>About</p><img src=x '))
	assert.equal(stored.kind, 'refusal')
	assert.equal(stored.reason, 'open-at-end')
	assert.match(stored.why, /left open/)
	assert.equal(logged.mock.callCount(), 1)
	assert.deepEqual(
		(await db.select().from(pageDrawingRefusals)).map(({ reason }) => reason),
		['open-at-end'],
	)
	assert.deepEqual(await db.select().from(pageDrawings), [])
})

test('a part over the size a drawing may be is refused', async () => {
	const { page, storePage } = await site()
	await page('About')
	await assert.rejects(
		storePage('about', drawing('Home', 'é'.repeat(MAX_DRAWING_BYTES / 2 + 1))),
		{ code: 'BAD_REQUEST' },
	)
})

test('a page or collection deleted takes its outcome with it, and all it kept in the storage', async () => {
	const { db, caller, kv, settled, page, storePage, readCollection } = await site()
	// Another page's, which stays.
	await page('Other')
	await storePage('other', drawing('Home', '<p>Other</p>'))
	const kept = [...kv.values.keys()]
	const { pageId } = await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	const { tagId } = await caller.adminTags.create({ name: 'News', published: true })
	await caller.drawings.storeCollection({
		stamp: BUILD,
		tagId,
		fingerprint: await readCollection('news'),
		publishedThemes: THEMES,
		siteDataFingerprint: SITE_DATA,
		frame: MAIN_FRAME,
		outcome: drawing('Home', '<ul></ul>'),
	})
	// A copy no row names, as a store that failed after writing it leaves.
	await kv.put(`page/${pageId}/part/left-over`, '<p>Left over</p>')
	await kv.put(`collection/${tagId}/part/left-over`, '<ul></ul>')
	await settled()
	await caller.adminPages.delete({ pageId })
	await caller.adminTags.delete({ tagId })
	await settled()
	assert.deepEqual(
		(await db.select().from(pageDrawings)).map(({ slug }) => slug),
		['other'],
	)
	assert.deepEqual(await db.select().from(collectionDrawings), [])
	assert.deepEqual([...kv.values.keys()].sort(), kept.sort())
})

// ─── The drawing storage (T-306) ─────────────────────────────────────────

test("a drawing's part and its page's content are kept in the storage, which its row names", async () => {
	const { db, kv, page, storePage } = await site()
	const { pageId } = await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	const row = await db.select().from(pageDrawings).get()
	assert.match(row.partKey, new RegExp(`^page/${pageId}/part/[0-9a-f-]{36}$`))
	assert.equal(kv.values.get(row.partKey), '<p>About</p>')
	assert.equal(kv.values.get(contentKey(pageId, 1)), contentJson)
})

test('the content kept is safe for a script and still the same JSON', async () => {
	const { caller, kv, page, storePage } = await site()
	const { pageId } = await page('About')
	const words = { type: 'doc', content: [{ type: 'text', text: '</script><!-- "$&"' }] }
	await caller.adminPages.save({
		pageId,
		contentJson: JSON.stringify(words),
		version: 1,
		newVersion: 2,
		savedFrom: randomUUID(),
	})
	await storePage('about', drawing('Home', '<p>About</p>'))
	const kept = kv.values.get(contentKey(pageId, 2))
	assert.ok(!kept.includes('<'))
	assert.deepEqual(JSON.parse(kept), words)
})

test('a drawing stored again replaces its part, and its content copy once the page is past its version', async () => {
	const { db, caller, kv, settled, page, storePage } = await site()
	const { pageId } = await page('About')
	await storePage('about', drawing('Home', '<p>About</p>'))
	const first = (await db.select().from(pageDrawings).get()).partKey
	// The same version again: a new part, the content left as it is.
	kv.values.set(contentKey(pageId, 1), 'as it was')
	await storePage('about', drawing('Home', '<p>About again</p>'))
	await settled()
	const second = (await db.select().from(pageDrawings).get()).partKey
	assert.notEqual(second, first)
	assert.deepEqual([...kv.values.keys()].sort(), [contentKey(pageId, 1), second].sort())
	assert.equal(kv.values.get(contentKey(pageId, 1)), 'as it was')
	// A new version: its content kept, the old version's deleted.
	await caller.adminPages.save({
		pageId,
		contentJson,
		version: 1,
		newVersion: 2,
		savedFrom: randomUUID(),
	})
	await storePage('about', drawing('Home', '<p>About</p>'))
	await settled()
	const third = (await db.select().from(pageDrawings).get()).partKey
	assert.deepEqual([...kv.values.keys()].sort(), [contentKey(pageId, 2), third].sort())
})

test('a collection stored again replaces its part', async () => {
	const { db, caller, kv, settled, readCollection } = await site()
	const { tagId } = await caller.adminTags.create({ name: 'News', published: true })
	const store = async (part) =>
		caller.drawings.storeCollection({
			stamp: BUILD,
			tagId,
			fingerprint: await readCollection('news'),
			publishedThemes: THEMES,
			siteDataFingerprint: SITE_DATA,
			frame: MAIN_FRAME,
			outcome: drawing('Home', part),
		})
	await store('<ul></ul>')
	await store('<ul><li>One</li></ul>')
	await settled()
	const { partKey } = await db.select().from(collectionDrawings).get()
	assert.match(partKey, new RegExp(`^collection/${tagId}/part/`))
	assert.deepEqual([...kv.values.entries()], [[partKey, '<ul><li>One</li></ul>']])
})

test('a store the storage refuses fails, and stores nothing, so the page is still listed', async () => {
	const { db, kv, page, storePage, listed } = await site()
	await page('About')
	kv.failing = true
	await assert.rejects(storePage('about', drawing('Home', '<p>About</p>')), {
		code: 'INTERNAL_SERVER_ERROR',
	})
	assert.deepEqual(await db.select().from(pageDrawings), [])
	assert.deepEqual((await listed()).pages, ['about'])
})

test('a site with no drawing storage has nothing to draw, and refuses a store', async () => {
	const { page, storePage, listed } = await site({ storage: false })
	await page('About')
	assert.deepEqual((await listed()).pages, [])
	await assert.rejects(storePage('about', drawing('Home', '<p>About</p>')), {
		code: 'INTERNAL_SERVER_ERROR',
	})
})
