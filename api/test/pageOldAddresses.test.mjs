// From api/: pnpm test, which builds dist/ first. A page's old addresses (T-309), as the server
// reads them (oldAddressTarget), after the admin's own calls.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { oldAddressTarget } from '../dist/domain/pageOldAddresses.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'

const db = drizzle(createMemoryD1())
const admin = appRouter.createCaller({
	db,
	session: { checkedUser: async () => ({ roles: ['admin'] }) },
	appAddresses: readTestAddresses,
	env: {},
})
const contentJson = JSON.stringify({ type: 'doc', content: [] })
const addPage = (name) =>
	admin.adminPages.create({ name, contentJson, savedFrom: randomUUID(), newVersion: 1 })
const publish = (pageId) => admin.adminPages.update({ pageId, published: true })
const setSlug = (pageId, slug) => admin.adminPages.update({ pageId, slug })
const leadsTo = (slug) => oldAddressTarget(db, slug)

test("a published page's old addresses lead to where it is now", async () => {
	const page = await addPage('Story')
	await publish(page.pageId)
	await setSlug(page.pageId, 'our-story')
	assert.equal(await leadsTo('story'), 'our-story')
	await setSlug(page.pageId, 'about/story')
	// Both, straight to it.
	assert.equal(await leadsTo('story'), 'about/story')
	assert.equal(await leadsTo('our-story'), 'about/story')
	assert.equal(await leadsTo('about/story'), null)
})

test('a page moving back to an old address takes it', async () => {
	const page = await addPage('Prices')
	await publish(page.pageId)
	await setSlug(page.pageId, 'pricing')
	await setSlug(page.pageId, 'prices')
	assert.equal(await leadsTo('prices'), null)
	assert.equal(await leadsTo('pricing'), 'prices')
})

test('a page given an old address in the slug prompt takes it from its page', async () => {
	const old = await addPage('Team')
	await publish(old.pageId)
	await setSlug(old.pageId, 'people')
	const other = await addPage('Crew')
	await setSlug(other.pageId, 'team')
	assert.equal(await leadsTo('team'), null)
	// Renamed away again, the draft keeps no old address, and the first page's isn't back.
	await setSlug(other.pageId, 'crew')
	assert.equal(await leadsTo('team'), null)
})

test("a slug made from a new page's name skips old addresses", async () => {
	const page = await addPage('Visit')
	await publish(page.pageId)
	await setSlug(page.pageId, 'visit-us')
	const draft = await addPage('Visit')
	assert.equal(draft.slug, 'visit-2')
	assert.equal(await leadsTo('visit'), 'visit-us')
})

test("a draft's slug changes keep no old address, and one unpublished isn't led to", async () => {
	const draft = await addPage('Untitled')
	await setSlug(draft.pageId, 'plans')
	assert.equal(await leadsTo('untitled'), null)

	const page = await addPage('Menu')
	await publish(page.pageId)
	await setSlug(page.pageId, 'food')
	await admin.adminPages.update({ pageId: page.pageId, published: false })
	assert.equal(await leadsTo('menu'), null)
	await publish(page.pageId)
	assert.equal(await leadsTo('menu'), 'food')
})

test("the home page's slug isn't kept: its address is /", async () => {
	const page = await addPage('Home')
	assert.equal(page.slug, 'home')
	await publish(page.pageId)
	await setSlug(page.pageId, 'welcome')
	assert.equal(await leadsTo('home'), null)
	// A page made the home page leads there from its old address.
	await setSlug(page.pageId, 'home')
	assert.equal(await leadsTo('welcome'), 'home')
})

test("a deleted page's old addresses go with it", async () => {
	const page = await addPage('Events')
	await publish(page.pageId)
	await setSlug(page.pageId, 'whats-on')
	await admin.adminPages.delete({ pageId: page.pageId })
	assert.equal(await leadsTo('events'), null)
	// And the slug is free for a new page's name again.
	assert.equal((await addPage('Events')).slug, 'events')
})

test('a refused slug change keeps no old address', async () => {
	const taken = await addPage('Kitchen')
	const page = await addPage('Pantry')
	await publish(page.pageId)
	await assert.rejects(setSlug(page.pageId, taken.slug), { code: 'CONFLICT' })
	assert.equal(await leadsTo('pantry'), null)
})
