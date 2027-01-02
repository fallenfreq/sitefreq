// From api/: pnpm test, which builds dist/ first. Uploaded pictures (T-302): adding one, and the
// pages using each.
import { uploadAddress } from '@sitefreq/shared/uploads'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { withinSearch } from '../dist/domain/pictures.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { sitePagePictures, sitePictures } from '../dist/schemas/picture.js'
import { refusal } from '../dist/server/calls.js'
import { readTestAddresses } from './appRoutes.mjs'

const WEBP = [...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBPVP8 '), 1, 2, 3]

function site({ roles = ['admin'], put, storage = true } = {}) {
	const db = drizzle(createMemoryD1())
	const kept = new Map()
	const PICTURES = {
		getWithMetadata: async () => ({ value: null, metadata: null }),
		put: put ?? (async (id, file, options) => void kept.set(id, { file, ...options })),
		delete: async (id) => void kept.delete(id),
	}
	const calls = appRouter.createCaller({
		db,
		env: storage ? { PICTURES } : {},
		session: { checkedUser: async () => ({ roles }) },
		appAddresses: readTestAddresses,
	})
	return { db, kept, calls }
}

const form = ({ bytes = WEBP, type = 'image/webp', ...said } = {}) => {
	const data = new FormData()
	for (const [key, value] of Object.entries({
		name: 'two loaves.jpg',
		description: ' Two loaves ',
		width: '1200',
		height: '900',
		...said,
	}))
		data.set(key, value)
	data.set('file', new Blob([new Uint8Array(bytes)], { type }), 'blob')
	return data
}

test('a picture is stored: its file under its id, and what it is', async () => {
	const { calls, kept, db } = site()
	const added = await calls.adminPictures.add(form())
	assert.deepEqual(
		{ ...added, pictureId: undefined, createdAt: undefined },
		{
			pictureId: undefined,
			createdAt: undefined,
			name: 'two loaves.jpg',
			description: 'Two loaves',
			contentType: 'image/webp',
			bytes: WEBP.length,
			width: 1200,
			height: 900,
		},
	)
	assert.deepEqual([...new Uint8Array(kept.get(added.pictureId).file)], WEBP)
	assert.deepEqual(kept.get(added.pictureId).metadata, { contentType: 'image/webp' })
	assert.equal((await db.select().from(sitePictures)).length, 1)
})

test("a picture's description is kept, and one not there answers 404", async () => {
	const { calls, db } = site()
	const { pictureId } = await calls.adminPictures.add(form())
	await calls.adminPictures.describe({ pictureId, description: ' Two loaves ' })
	assert.equal((await db.select().from(sitePictures))[0].description, 'Two loaves')
	await assert.rejects(
		calls.adminPictures.describe({ pictureId: randomUUID(), description: 'None' }),
		{ code: 'NOT_FOUND' },
	)
})

test("its type is how the file starts, whatever it's sent as", async () => {
	const { calls } = site()
	const typeOf = async (bytes) => (await calls.adminPictures.add(form({ bytes }))).contentType
	assert.equal(await typeOf([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg')
	assert.equal(await typeOf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png')
	assert.equal(await typeOf(Buffer.from('GIF89a....')), 'image/gif')
	for (const before of [
		'',
		'\uFEFF<?xml version="1.0" encoding="UTF-8"?>\n',
		'<?xml version="1.0"?>\n<!-- Made by <svg> Maker --><!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [\n<!ENTITY ns "http://www.w3.org/2000/svg">\n]>\n',
	])
		assert.equal(
			await typeOf(Buffer.from(`${before}<svg xmlns="http://www.w3.org/2000/svg"/>`)),
			'image/svg+xml',
			before,
		)
	for (const text of [
		'<html><svg xmlns="http://www.w3.org/2000/svg"/></html>',
		'<!-- <svg> -->',
		'<!-- <svg>',
		'<svgs>',
		'<script>',
		'RIFF1234WAVE',
		'',
	])
		await assert.rejects(calls.adminPictures.add(form({ bytes: Buffer.from(text) })), {
			code: 'BAD_REQUEST',
			message: "This isn't a JPEG, PNG, WebP, GIF or SVG picture",
		})
})

test('a file made to look like the start of an SVG for ever is refused at once', async () => {
	const { calls } = site()
	for (const start of [
		'<!DOCTYPE',
		'<!DOCTYPE [',
		'<!DOCTYPE []',
		'<!--',
		'<?',
		'<!---->',
		' ',
	]) {
		const bytes = Buffer.from(start.repeat(20_000 / start.length) + 'a'.repeat(20_000))
		const began = performance.now()
		await assert.rejects(calls.adminPictures.add(form({ bytes })), { code: 'BAD_REQUEST' })
		const once = Buffer.from(start + 'a '.repeat(10_000))
		await assert.rejects(calls.adminPictures.add(form({ bytes: once })), {
			code: 'BAD_REQUEST',
		})
		assert.ok(performance.now() - began < 100, `${start}: ${performance.now() - began} ms`)
	}
})

test('one too large, with no size or with no name is refused, and nothing is stored', async () => {
	const { calls, kept } = site()
	const large = [...WEBP, ...new Array(3_000_000).fill(0)]
	await assert.rejects(calls.adminPictures.add(form({ bytes: large })), {
		message: 'A picture can be at most 3 MB',
	})
	for (const said of [{ width: '' }, { height: '0' }, { width: 'wide' }, { name: ' ' }])
		await assert.rejects(calls.adminPictures.add(form(said)), { code: 'BAD_REQUEST' })
	assert.equal(kept.size, 0)
})

test('only an admin adds one', async () => {
	const { calls, kept } = site({ roles: [] })
	await assert.rejects(calls.adminPictures.add(form()), { code: 'FORBIDDEN' })
	assert.equal(kept.size, 0)
})

test('a site with no picture storage says so', async () => {
	const { calls } = site({ storage: false })
	await assert.rejects(calls.adminPictures.add(form()), { code: 'PRECONDITION_FAILED' })
	// The rest works: the page frame every site starts with.
	assert.deepEqual(
		(await calls.adminPages.list()).map(({ slug }) => slug),
		['main-frame'],
	)
})

test("the day's limit is said in words, and leaves no row", async () => {
	const { calls, db } = site({
		put: async () => {
			throw new Error('KV put() limit exceeded for the day.')
		},
	})
	await assert.rejects(calls.adminPictures.add(form()), { code: 'TOO_MANY_REQUESTS' })
	assert.deepEqual(await db.select().from(sitePictures), [])
})

test('storage that takes no file says it may be full, and leaves no row', async () => {
	const { calls, db } = site({
		put: async () => {
			throw new Error('No room')
		},
	})
	await assert.rejects(calls.adminPictures.add(form()), {
		code: 'SERVICE_UNAVAILABLE',
		message: "The picture couldn't be kept. The site's picture storage may be full",
	})
	assert.deepEqual(await db.select().from(sitePictures), [])
})

test("a picture whose row can't be written leaves no file", async () => {
	const { calls, kept, db } = site()
	await db.run('drop table site_page_pictures')
	await db.run('drop table site_pictures')
	await assert.rejects(calls.adminPictures.add(form()))
	assert.equal(kept.size, 0)
})

// ─── The pages using each ────────────────────────────────────────────────

const content = (...ids) =>
	JSON.stringify({
		type: 'doc',
		content: ids.map((id) => ({ type: 'image', attrs: { src: uploadAddress(id) } })),
	})
const usesOf = async (db, pageId) =>
	(await db.select().from(sitePagePictures))
		.filter((use) => use.pageId === pageId)
		.map(({ pictureId }) => pictureId)
		.sort()

test('a page saved uses the pictures it names, each once, and no other', async () => {
	const { calls, db } = site()
	const add = async () => (await calls.adminPictures.add(form())).pictureId
	const [a, b, c] = [await add(), await add(), await add()]
	const savedFrom = randomUUID()
	const page = await calls.adminPages.create({
		name: 'Bakery',
		contentJson: content(a, a, b, randomUUID()),
		savedFrom,
		newVersion: 1,
	})
	assert.deepEqual(await usesOf(db, page.pageId), [a, b].sort())

	const save = (contentJson, version, newVersion, key = savedFrom) =>
		calls.adminPages.save({
			pageId: page.pageId,
			contentJson,
			version,
			newVersion,
			savedFrom: key,
		})
	await save(content(b, c), 1, 2)
	assert.deepEqual(await usesOf(db, page.pageId), [b, c].sort())

	// A save refused, as somebody else's came first, changes nothing.
	await assert.rejects(save(content(a), 1, 2, randomUUID()), { code: 'CONFLICT' })
	await assert.rejects(save(content(a), 1, 5, randomUUID()), { code: 'CONFLICT' })
	assert.deepEqual(await usesOf(db, page.pageId), [b, c].sort())

	await save(content(), 2, 3)
	assert.deepEqual(await usesOf(db, page.pageId), [])
})

test("one page's save leaves another's pictures alone", async () => {
	const { calls, db } = site()
	const { pictureId } = await calls.adminPictures.add(form())
	const make = (name, contentJson) =>
		calls.adminPages.create({ name, contentJson, savedFrom: randomUUID(), newVersion: 1 })
	const kept = await make('Kept', content(pictureId))
	await make('Other', content())
	assert.deepEqual(await usesOf(db, kept.pageId), [pictureId])
})

test("a page with more pictures than one statement's values uses them all", async () => {
	const { calls, db } = site()
	const ids = []
	for (let i = 0; i < 205; i++) ids.push((await calls.adminPictures.add(form())).pictureId)
	const page = await calls.adminPages.create({
		name: 'Gallery',
		contentJson: content(...ids),
		savedFrom: randomUUID(),
		newVersion: 1,
	})
	assert.deepEqual(await usesOf(db, page.pageId), ids.toSorted())
})

test("a picture in use can't be deleted; once its page is, it can", async () => {
	const { calls, db } = site()
	const { pictureId } = await calls.adminPictures.add(form())
	const page = await calls.adminPages.create({
		name: 'Uses it',
		contentJson: content(pictureId),
		savedFrom: randomUUID(),
		newVersion: 1,
	})
	await assert.rejects(db.delete(sitePictures))
	await calls.adminPages.delete({ pageId: page.pageId })
	await db.delete(sitePictures)
	assert.deepEqual(await db.select().from(sitePictures), [])
})

// ─── Finding and deleting them ───────────────────────────────────────────

test('they are listed newest first, a page at a time, each once however many pages use it', async () => {
	const { calls, db } = site()
	for (let i = 0; i < 65; i++) await calls.adminPictures.add(form({ name: `p${i}` }))
	const all = await db.select().from(sitePictures)
	for (const name of ['One', 'Two'])
		await calls.adminPages.create({
			name,
			contentJson: content(all[0].pictureId),
			savedFrom: randomUUID(),
			newVersion: 1,
		})
	const first = await calls.adminPictures.list({})
	assert.equal(first.pictures.length, 60)
	const second = await calls.adminPictures.list({ cursor: first.next })
	assert.equal(second.next, null)
	const ids = [...first.pictures, ...second.pictures].map(({ pictureId }) => pictureId)
	assert.deepEqual(ids.toSorted(), all.map(({ pictureId }) => pictureId).toSorted())
	const times = [...first.pictures, ...second.pictures].map(({ createdAt }) => +createdAt)
	assert.deepEqual(
		times,
		times.toSorted((a, b) => b - a),
	)
})

test('a search finds every word, in the name or the description, however long', async () => {
	const { calls } = site()
	const add = (name) => calls.adminPictures.add(form({ name, description: '' }))
	const { pictureId } = await add('IMG_2041.webp')
	await calls.adminPictures.describe({ pictureId, description: 'Two loaves by a window' })
	await add('shop front.webp')
	const long = 'WhatsApp-Image-2026-12-28-at-12.30.45-from-the-bakery-window.jpeg'
	await add(long)
	const found = async (search) =>
		(await calls.adminPictures.list({ search })).pictures.map(({ name }) => name)
	assert.deepEqual(await found('loaves 2041'), ['IMG_2041.webp'])
	assert.deepEqual(await found('SHOP'), ['shop front.webp'])
	assert.deepEqual(await found('loaves shop'), [])
	assert.deepEqual(await found(long), [long])
	assert.deepEqual(await found('ψωμί'.repeat(20)), [])
})

// D1 refuses a longer pattern, which SQLite here doesn't.
test("a word searched for is cut to D1's 50 bytes, its two % among them, never within a letter", () => {
	assert.equal(withinSearch('short'), 'short')
	assert.equal(withinSearch('a'.repeat(60)), 'a'.repeat(48))
	assert.equal(withinSearch('ψ'.repeat(60)), 'ψ'.repeat(24))
	assert.equal(withinSearch(`a${'🍞'.repeat(20)}`), `a${'🍞'.repeat(11)}`)
})

test('the space used is what their files take', async () => {
	const { calls } = site()
	assert.deepEqual(await calls.adminPictures.space(), { pictures: 0, bytes: 0 })
	await calls.adminPictures.add(form())
	await calls.adminPictures.add(form())
	assert.deepEqual(await calls.adminPictures.space(), { pictures: 2, bytes: WEBP.length * 2 })
})

test('one in use says where and is kept; taken off, it is unused and deleted with its file', async () => {
	const { calls, kept } = site()
	const { pictureId } = await calls.adminPictures.add(form())
	const savedFrom = randomUUID()
	const page = await calls.adminPages.create({
		name: 'Bakery',
		contentJson: content(pictureId),
		savedFrom,
		newVersion: 1,
	})
	const unused = async () => (await calls.adminPictures.list({ isUnused: true })).pictures.length
	assert.deepEqual(await calls.adminPictures.uses({ pictureId }), {
		pages: [{ pageId: page.pageId, name: 'Bakery', slug: 'bakery' }],
		entries: [],
	})
	assert.equal(await unused(), 0)
	await assert.rejects(calls.adminPictures.delete({ pictureId }), { code: 'CONFLICT' })
	assert.equal(kept.size, 1)

	await calls.adminPages.save({
		pageId: page.pageId,
		contentJson: content(),
		version: 1,
		newVersion: 2,
		savedFrom,
	})
	assert.equal(await unused(), 1)
	await calls.adminPictures.delete({ pictureId })
	assert.equal(kept.size, 0)
	assert.deepEqual((await calls.adminPictures.list({})).pictures, [])
	// Sent again after a lost answer.
	await calls.adminPictures.delete({ pictureId })
})

// ─── The site's data using them (T-367) ──────────────────────────────────

const saveLogo = (calls, address, version = 0) =>
	calls.adminSiteData.save({
		id: 'siteLogo',
		value: JSON.stringify(address),
		version,
		newVersion: version + 1,
		savedFrom: randomUUID(),
	})

test("the logo's picture says so and is kept; taken off, it is unused and deleted", async () => {
	const { calls, kept } = site()
	const { pictureId } = await calls.adminPictures.add(form())
	await saveLogo(calls, uploadAddress(pictureId))
	const unused = async () => (await calls.adminPictures.list({ isUnused: true })).pictures.length
	assert.deepEqual(await calls.adminPictures.uses({ pictureId }), {
		pages: [],
		entries: [{ id: 'siteLogo', label: 'Logo' }],
	})
	assert.equal(await unused(), 0)
	await assert.rejects(calls.adminPictures.delete({ pictureId }), {
		code: 'CONFLICT',
		message: "Logo in the site's data uses this picture: take it off there first",
	})
	assert.equal(kept.size, 1)

	await saveLogo(calls, null, 1)
	assert.equal(await unused(), 1)
	await calls.adminPictures.delete({ pictureId })
	assert.equal(kept.size, 0)
})

test('an entry an admin added uses the pictures its value holds, as the logo does', async () => {
	const { calls } = site()
	const add = async () => (await calls.adminPictures.add(form())).pictureId
	const [a, b] = [await add(), await add()]
	await calls.adminSiteData.add({
		id: 'gallery',
		type: JSON.stringify({ type: 'array', items: { type: 'string' } }),
		value: JSON.stringify([uploadAddress(a), uploadAddress(b)]),
		savedFrom: randomUUID(),
	})
	await saveLogo(calls, uploadAddress(a))
	assert.deepEqual((await calls.adminPictures.uses({ pictureId: a })).entries, [
		{ id: 'gallery', label: 'gallery' },
		{ id: 'siteLogo', label: 'Logo' },
	])
	await assert.rejects(calls.adminPictures.delete({ pictureId: b }), {
		message: "gallery in the site's data uses this picture: take it off there first",
	})
})

test('those not used are listed a whole page at a time, however many the data holds', async () => {
	const { calls } = site()
	for (let i = 0; i < 70; i++) await calls.adminPictures.add(form())
	const first = await calls.adminPictures.list({})
	const second = await calls.adminPictures.list({ cursor: first.next })
	const ids = [...first.pictures, ...second.pictures].map(({ pictureId }) => pictureId)
	// The first 65 listed are in the data: the 5 left come after more than a page's worth of them.
	await calls.adminSiteData.add({
		id: 'gallery',
		type: JSON.stringify({ type: 'array' }),
		value: JSON.stringify(ids.slice(0, 65).map(uploadAddress)),
		savedFrom: randomUUID(),
	})
	const listed = await calls.adminPictures.list({ isUnused: true })
	assert.deepEqual(
		listed.pictures.map(({ pictureId }) => pictureId),
		ids.slice(65),
	)
	assert.equal(listed.next, null)
})

// ─── What a form is refused for before it's read ─────────────────────────

test("another site's form is refused, and one too large or with no size stated", () => {
	const origins = ['https://bakery.test']
	const ask = (headers, method = 'POST') =>
		refusal(
			new Request('https://bakery.test/trpc/adminPictures.add', { method, headers }),
			origins,
		)?.status
	const sent = {
		'Sec-Fetch-Site': 'same-origin',
		'Content-Type': 'multipart/form-data; boundary=x',
		'Content-Length': '400000',
	}
	assert.equal(ask(sent), undefined)
	assert.equal(ask({ ...sent, 'Sec-Fetch-Site': 'cross-site' }), 403)
	assert.equal(ask({ ...sent, 'Content-Length': '6000000' }), 413)
	const { 'Content-Length': _, ...unsized } = sent
	assert.equal(ask(unsized), 413)
	assert.equal(ask({ ...sent, 'Content-Type': 'text/plain' }), 415)
	assert.equal(ask({ ...sent, 'Content-Type': 'application/json' }), undefined)
	assert.equal(ask({}, 'GET'), undefined)
})
