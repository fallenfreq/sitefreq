// From api/: pnpm test, which builds dist/ first: the routes are read from it.
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import superjson from 'superjson'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'

const d1 = createMemoryD1()
const context = {
	db: drizzle(d1),
	session: { checkedUser: async () => ({ roles: ['admin'] }) },
	appAddresses: readTestAddresses,
	// No drawing storage.
	env: {},
}
const admin = appRouter.createCaller(context)
const contentJson = JSON.stringify({ type: 'doc', content: [] })
// A new page's first save, from an editor of its own.
const firstSave = () => ({ savedFrom: randomUUID(), newVersion: 1 })
const addPage = (name) => admin.adminPages.create({ name, contentJson, ...firstSave() })
const taken = { code: 'CONFLICT', message: 'That slug is already in use' }

test('a slug the admin chooses that another row has answers 409', async () => {
	const about = await addPage('About')
	const contact = await addPage('Contact')
	await assert.rejects(
		admin.adminPages.update({ pageId: contact.pageId, slug: about.slug }),
		taken,
	)

	const news = await admin.adminTags.create({ name: 'News' })
	const events = await admin.adminTags.create({ name: 'Events' })
	await assert.rejects(admin.adminTags.update({ tagId: events.tagId, slug: news.slug }), taken)
	await assert.rejects(admin.adminTags.create({ name: 'Other', slug: news.slug }), taken)
})

// The test site's /shop matches every address that starts with it: /shop-2, /shopping.
test("a name whose every address a site's route takes is refused, not looked at for ever", async () => {
	await assert.rejects(addPage('Shop'), {
		code: 'BAD_REQUEST',
		message: 'Every address made from this name is taken: choose another name',
	})
	// A route of one address leaves the next number.
	assert.equal((await addPage('Blog')).slug, 'blog-2')
})

test('a slug made from a name fits its column, so its address takes it', async () => {
	const long = 'a'.repeat(256)
	const first = await addPage(long)
	const second = await addPage(long)
	assert.equal(first.slug, long)
	assert.equal(second.slug, `${'a'.repeat(254)}-2`)
	// 𠀀 is two code units, and the cut that makes room for -2 falls between them: the half goes.
	const astral = `a${'𠀀'.repeat(127)}b`
	await addPage(astral)
	const halved = await addPage(astral)
	assert.ok(halved.slug.isWellFormed())
	for (const { slug } of [first, second, halved]) {
		assert.ok(slug.length <= 256)
		assert.equal((await admin.adminPages.getBySlug({ slug }))?.slug, slug)
	}
})

test('a slug holds letters and numbers in any alphabet, lowercased and composed', async () => {
	const slugs = []
	for (const name of ['Ελλάδα', 'Москва 2026', '日本', 'Café', 'Cafe\u0301']) {
		slugs.push((await addPage(name)).slug)
	}
	// The last is the same name with its accent stored apart, so the same slug, moved aside.
	assert.deepEqual(slugs, ['ελλάδα', 'москва-2026', '日本', 'café', 'café-2'])
	assert.equal((await admin.adminPages.getBySlug({ slug: 'ΕΛΛΆΔΑ' }))?.name, 'Ελλάδα')
	assert.equal((await admin.adminPages.getBySlug({ slug: 'cafe\u0301' }))?.name, 'Café')

	const tag = await admin.adminTags.create({ name: 'News' })
	await admin.adminTags.update({ tagId: tag.tagId, slug: 'Νέα' })
	assert.equal((await admin.publicTags.getBySlug({ slug: 'νέα' }))?.tagId, tag.tagId)
	// Lowercased after the hyphens, as an address is, so an all-capitals address finds the page.
	await addPage('ΟΔΟΣ.ΤΕΣΤ')
	assert.equal((await admin.adminPages.getBySlug({ slug: 'ΟΔΟΣ-ΤΕΣΤ' }))?.name, 'ΟΔΟΣ.ΤΕΣΤ')
	// Lowercased, İ leaves a dot on its i, which goes: istanbul, as it's typed.
	assert.equal((await addPage('İstanbul')).slug, 'istanbul')
	assert.equal((await admin.adminPages.getBySlug({ slug: 'İSTANBUL' }))?.name, 'İstanbul')
	// What shows nothing (the selector after ☀ and ❤) and marks on nothing are dropped.
	assert.equal((await addPage('Summer ☀\ufe0f')).slug, 'summer')
	for (const slug of ['a b', 'a_b', 'a/b', 'a\ufe0f', '\u0301a']) {
		await assert.rejects(admin.adminTags.update({ tagId: tag.tagId, slug }), {
			code: 'BAD_REQUEST',
		})
	}
})

test("a page's slug may have several parts, each a slug; a collection's has one", async () => {
	const page = await addPage('Team')
	await admin.adminPages.update({ pageId: page.pageId, slug: 'About/Team' })
	assert.equal((await admin.adminPages.getBySlug({ slug: 'about/team' }))?.pageId, page.pageId)
	for (const slug of ['about//team', '/about', 'about/', 'about/a b', 'about/a.b']) {
		await assert.rejects(admin.adminPages.update({ pageId: page.pageId, slug }), {
			code: 'BAD_REQUEST',
			message: /with \/ between its parts/,
		})
	}
	// The platform has every address under its first parts.
	await assert.rejects(admin.adminPages.update({ pageId: page.pageId, slug: 'admin/team' }), {
		code: 'BAD_REQUEST',
		message: "The address /admin/team is the platform's: choose another",
	})
	const tag = await admin.adminTags.create({ name: 'Parts' })
	await assert.rejects(admin.adminTags.update({ tagId: tag.tagId, slug: 'a/b' }), {
		code: 'BAD_REQUEST',
	})
})

// A visitor can type any address: one that can't be a slug names nothing, so a read by address
// answers as for a slug no row has, by the rule a slug is saved by, rather than refusing it.
test("a read by an address that can't be a slug finds nothing, rather than refusing it", async () => {
	for (const slug of ['about.html', 'a b', '', 'a'.repeat(300), '%E0']) {
		assert.equal(await admin.publicPages.getBySlug({ slug }), null, slug)
		assert.equal(await admin.adminPages.getBySlug({ slug }), null, slug)
		assert.equal(await admin.publicTags.getBySlug({ slug }), null, slug)
		assert.deepEqual(
			await admin.publicPages.listByCollection({ collectionSlug: slug }),
			[],
			slug,
		)
		assert.deepEqual(
			await admin.adminPages.listByCollection({ collectionSlug: slug }),
			[],
			slug,
		)
	}
})

test("a page's address can't be taken: refused where it's chosen, skipped where it's made", async () => {
	const page = await addPage('Words')
	for (const [slug, said] of [
		['admin', "The address /admin is the platform's: choose another"],
		['Glossary', "The address /glossary is the platform's: choose another"],
		['trpc', "The address /trpc is the platform's: choose another"],
		['contact', "The address /contact is one of the site's own pages: choose another"],
	])
		await assert.rejects(admin.adminPages.update({ pageId: page.pageId, slug }), {
			code: 'BAD_REQUEST',
			message: said,
		})
	assert.equal((await addPage('Glossary')).slug, 'glossary-2')
	assert.equal((await addPage('Contact us')).slug, 'contact-us')
	assert.equal((await addPage('Administer')).slug, 'administer')
	// A collection's address is under /c/, so its slug can be one.
	assert.equal((await admin.adminTags.create({ name: 'Admin' })).slug, 'admin')
})

test('a stored page whose address was taken since can still be read, and the list says so', async () => {
	const page = await addPage('Soon taken')
	await d1
		.prepare('UPDATE site_pages SET slug = ? WHERE page_id = ?')
		.bind('blog', page.pageId)
		.run()
	assert.equal((await admin.adminPages.getBySlug({ slug: 'blog' }))?.pageId, page.pageId)
	const listed = async () =>
		(await admin.adminPages.list()).find(({ pageId }) => pageId === page.pageId)?.addressTaken
	assert.equal(await listed(), "The address /blog is one of the site's own pages: choose another")
	await admin.adminPages.update({ pageId: page.pageId, slug: 'soon-taken' })
	assert.equal(await listed(), null)
})

test('a name with no letter or number, which makes no slug, is refused', async () => {
	const refused = {
		code: 'BAD_REQUEST',
		message: 'A name needs a letter or a number for its address',
	}
	await assert.rejects(addPage('!!!'), refused)
	await assert.rejects(addPage('❤\ufe0f'), refused)
	// A Hangul filler: a letter that shows nothing.
	await assert.rejects(addPage('\u3164'), refused)
	await assert.rejects(admin.adminTags.create({ name: '🎉' }), refused)
})

test('however many rows share a name, the next gets a slug', async () => {
	const pages = []
	for (let i = 0; i < 52; i++) pages.push(await addPage('Many'))
	assert.equal(pages.at(-1).slug, 'many-52')
	await admin.adminPages.delete({ pageId: pages[2].pageId })
	assert.equal((await addPage('Many')).slug, 'many-3')
})

// A new page and its collections are one write: made first, a page whose collections then failed
// was left out of them for good.
test('a new page goes into its collections as it is made', async () => {
	const first = await admin.adminTags.create({ name: 'First collection' })
	const second = await admin.adminTags.create({ name: 'Second collection' })
	const listed = async (tag) =>
		(await admin.adminPages.listByCollection({ collectionSlug: tag.slug })).map(
			(row) => row.pageId,
		)
	const a = await admin.adminPages.create({
		name: 'Collected',
		contentJson,
		tagIds: [first.tagId],
		...firstSave(),
	})
	// The same name, so moved aside to -2: each page gets its own collections.
	const b = await admin.adminPages.create({
		name: 'Collected',
		contentJson,
		tagIds: [first.tagId, second.tagId],
		...firstSave(),
	})
	assert.equal(b.slug, 'collected-2')
	assert.deepEqual((await listed(first)).sort(), [a.pageId, b.pageId].sort())
	assert.deepEqual(await listed(second), [b.pageId])
	// A collection that isn't there (deleted meanwhile) is left out; the page is still made.
	await admin.adminTags.delete({ tagId: second.tagId })
	const c = await admin.adminPages.create({
		name: 'Lone',
		contentJson,
		tagIds: [second.tagId],
		...firstSave(),
	})
	assert.equal((await admin.adminPages.getWithTags({ pageId: c.pageId }))?.tags.length, 0)
})

// A page's collections were sent whole, from the list on screen: one ticked while the list hadn't
// loaded took the page out of the rest.
test("a page's collections change one at a time, the others left as they are", async () => {
	const news = await admin.adminTags.create({ name: 'Tick news' })
	const events = await admin.adminTags.create({ name: 'Tick events' })
	const shop = await admin.adminTags.create({ name: 'Tick shop' })
	const { pageId } = await admin.adminPages.create({
		name: 'Ticked',
		contentJson,
		tagIds: [news.tagId, events.tagId],
		...firstSave(),
	})
	const tags = async () =>
		(await admin.adminPages.getWithTags({ pageId }))?.tags.map((t) => t.tagId).sort()
	await admin.adminPages.setTag({ pageId, tagId: shop.tagId, tagged: true })
	assert.deepEqual(await tags(), [news.tagId, events.tagId, shop.tagId].sort())
	// Sent again, as after a lost answer: no change, no error.
	await admin.adminPages.setTag({ pageId, tagId: shop.tagId, tagged: true })
	await admin.adminPages.setTag({ pageId, tagId: news.tagId, tagged: false })
	await admin.adminPages.setTag({ pageId, tagId: news.tagId, tagged: false })
	assert.deepEqual(await tags(), [events.tagId, shop.tagId].sort())

	// A collection or page deleted meanwhile answers 404, added or taken off.
	await admin.adminTags.delete({ tagId: shop.tagId })
	for (const tagged of [true, false]) {
		await assert.rejects(admin.adminPages.setTag({ pageId, tagId: shop.tagId, tagged }), {
			code: 'NOT_FOUND',
		})
		await assert.rejects(
			admin.adminPages.setTag({ pageId: 999_999, tagId: events.tagId, tagged }),
			{
				code: 'NOT_FOUND',
			},
		)
	}
	// The whole set isn't taken any more.
	await assert.rejects(admin.adminPages.update({ pageId, tagIds: [] }), { code: 'BAD_REQUEST' })
	assert.deepEqual(await tags(), [events.tagId])
})

test('a delete answers with what it deleted, and 404 when there was nothing to delete', async () => {
	const page = await addPage('Gone soon')
	assert.deepEqual(await admin.adminPages.delete({ pageId: page.pageId }), {
		pageId: page.pageId,
	})
	await assert.rejects(admin.adminPages.delete({ pageId: page.pageId }), {
		code: 'NOT_FOUND',
		message: 'Page not found',
	})

	const tag = await admin.adminTags.create({ name: 'Gone soon' })
	assert.deepEqual(await admin.adminTags.delete({ tagId: tag.tagId }), { tagId: tag.tagId })
	await assert.rejects(admin.adminTags.delete({ tagId: tag.tagId }), {
		code: 'NOT_FOUND',
		message: 'Collection not found',
	})
})

test('names are trimmed, and a name of spaces is refused', async () => {
	const page = await addPage('  Trimmed  ')
	assert.equal((await admin.adminPages.getBySlug({ slug: page.slug }))?.name, 'Trimmed')
	await assert.rejects(addPage('   '), { code: 'BAD_REQUEST' })
	await assert.rejects(admin.adminPages.update({ pageId: page.pageId, name: ' ' }), {
		code: 'BAD_REQUEST',
	})
	await assert.rejects(admin.adminTags.create({ name: '   ' }), { code: 'BAD_REQUEST' })
})

// A refusal as the client gets it: through tRPC's handler, whose errorFormatter createCaller skips.
const refusal = async (path, input) => {
	const response = await fetchRequestHandler({
		endpoint: '/trpc',
		req: new Request(`http://localhost/trpc/${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(superjson.serialize(input)),
		}),
		router: appRouter,
		createContext: () => context,
	})
	return { status: response.status, ...superjson.deserialize((await response.json()).error) }
}

test('a refused input sends its issues field by field, for the client to word', async () => {
	const spaces = await refusal('adminTags.create', { name: '   ' })
	assert.equal(spaces.status, 400)
	assert.deepEqual(spaces.data.zodError.formErrors, [])
	assert.deepEqual(Object.keys(spaces.data.zodError.fieldErrors), ['name'])

	// Any other refusal is in words already, a 400 of our own too.
	const noLetter = await refusal('adminTags.create', { name: '★' })
	assert.equal(noLetter.status, 400)
	assert.equal(noLetter.message, 'A name needs a letter or a number for its address')
	assert.equal(noLetter.data.zodError, null)
	const news = await admin.adminTags.create({ name: 'Refused' })
	const slugTaken = await refusal('adminTags.create', { name: 'Other', slug: news.slug })
	assert.equal(slugTaken.status, 409)
	assert.equal(slugTaken.message, 'That slug is already in use')
	assert.equal(slugTaken.data.zodError, null)
})
