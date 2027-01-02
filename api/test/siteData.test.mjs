// From api/: pnpm test, which builds dist/ first: the calls are read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { siteDataEntryId } from '../dist/domain/siteData/entries.js'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'
import { readTestAddresses } from './appRoutes.mjs'

// The site's saved data (T-304): what each entry takes, in the words an admin is told, and saving it.

const callerOf = (db, roles) =>
	appRouter.createCaller({
		db,
		appAddresses: readTestAddresses,
		session: { checkedUser: async () => (roles ? { roles } : null) },
	})
function site() {
	const db = drizzle(createMemoryD1())
	const admin = callerOf(db, ['admin'])
	const save = (id, value, order = {}) =>
		admin.adminSiteData.save({
			id,
			value: JSON.stringify(value),
			version: 0,
			newVersion: 1,
			savedFrom: randomUUID(),
			...order,
		})
	const get = async () => JSON.parse(await callerOf(db, null).publicSiteData.get())
	return { db, admin, save, get }
}
const listed = async (admin, id) =>
	(await admin.adminSiteData.list()).find((entry) => entry.id === id)

test('a new site has a title, an empty menu and no logo, with nothing saved', async () => {
	const { admin, get } = site()
	assert.deepEqual(await get(), { siteTitle: 'My site', mainMenu: [], siteLogo: null })
	assert.deepEqual(
		(await admin.adminSiteData.list()).map(({ help, ...entry }) => entry),
		[
			{
				id: 'siteTitle',
				label: 'Site title',
				type: null,
				editedAs: 'text',
				text: 'My site',
				version: 0,
			},
			{
				id: 'mainMenu',
				label: 'Main menu',
				type: null,
				editedAs: 'json',
				text: '[]',
				version: 0,
			},
			{
				id: 'siteLogo',
				label: 'Logo',
				type: null,
				editedAs: 'picture',
				text: '',
				version: 0,
			},
		],
	)
})

test('a title and a menu are saved, tidied, and given to everyone', async () => {
	const { admin, save, get } = site()
	assert.deepEqual(await save('siteTitle', '  Ada & Co  '), { text: 'Ada & Co', version: 1 })
	const menu = [
		{ to: '/contact', title: 'Contact', icon: 'info' },
		{ title: 'Portfolio', children: [{ title: 'Elsewhere', to: 'https://example.com' }] },
	]
	const { text } = await save('mainMenu', menu)
	assert.equal(
		text,
		`[
  {
    "title": "Contact",
    "icon": "info",
    "to": "/contact"
  },
  {
    "title": "Portfolio",
    "children": [
      {
        "title": "Elsewhere",
        "to": "https://example.com"
      }
    ]
  }
]`,
	)
	assert.equal((await listed(admin, 'mainMenu')).text, text)
	assert.deepEqual(await get(), { siteTitle: 'Ada & Co', mainMenu: menu, siteLogo: null })
})

test('a menu the nav could not draw is refused, naming the place', async () => {
	const { save, get } = site()
	const page = { title: 'A', to: '/a' }
	const refusals = [
		[{}, "The menu isn't a list: it starts with [ and ends with ]."],
		[['About'], "Item 1 isn't an item: it starts with { and ends with }."],
		[[page, { to: '/b' }], 'Item 2 has no title.'],
		[[{ titel: 'A', title: 'A', to: '/a' }], `Item 1 has "titel", which it doesn't take.`],
		[[{ title: 'A' }], 'Item 1 has no address (to) and no children.'],
		[
			[{ ...page, children: [page] }],
			'Item 1 has both an address (to) and children: a group only opens its links.',
		],
		[[{ title: 'A', children: [] }], 'Item 1 has an empty list of children.'],
		[
			[page, { title: 'B', children: [page, { title: 'C' }] }],
			'Item 2, link 2 has no address (to).',
		],
		[
			[{ title: 'A', children: [{ ...page, children: [page] }] }],
			`Item 1, link 1 has "children", which it doesn't take.`,
		],
	]
	for (const [menu, message] of refusals)
		await assert.rejects(save('mainMenu', menu), { code: 'BAD_REQUEST', message })
	await assert.rejects(save('siteTitle', ' '), { message: 'The title is empty.' })
	assert.deepEqual(await get(), { siteTitle: 'My site', mainMenu: [], siteLogo: null })
})

test('an address stays on the site or is a kind safe as a link', async () => {
	const { save } = site()
	const saveTo = (to, version) =>
		save('mainMenu', [{ title: 'A', to }], { version, newVersion: version + 1 })
	const safe = ['/', '/a#b', 'https://example.com', 'mailto:a@example.com', 'tel:+441234']
	for (const [version, to] of safe.entries()) await saveTo(to, version)
	for (const to of ['javascript:alert(1)', '//example.com', '/\\example.com', 'about', 'data:,a'])
		await assert.rejects(
			saveTo(to, safe.length),
			/^TRPCError: Item 1 has an address \(to\) that/,
		)
})

test('only an admin edits it', async () => {
	const { db } = site()
	await assert.rejects(callerOf(db, null).adminSiteData.list(), { code: 'UNAUTHORIZED' })
	await assert.rejects(callerOf(db, ['member']).adminSiteData.list(), { code: 'FORBIDDEN' })
})

test('a save from an older version is refused, and one sent again after a lost answer taken', async () => {
	const { save, get } = site()
	const mine = randomUUID()
	await save('siteTitle', 'Mine', { savedFrom: mine })
	const movedOn = {
		code: 'CONFLICT',
		message: 'This was saved somewhere else after you opened it',
	}
	// Both opened with none saved yet.
	await assert.rejects(save('siteTitle', 'Theirs'), movedOn)
	// Its answer never came, so it's sent from the same version, making a newer one.
	await save('siteTitle', 'Mine again', { savedFrom: mine, newVersion: 2 })
	await assert.rejects(save('siteTitle', 'Late', { savedFrom: mine, newVersion: 1 }), movedOn)
	await save('siteTitle', 'Theirs', { version: 2, newVersion: 3 })
	assert.equal((await get()).siteTitle, 'Theirs')
})

// The entries an admin adds (T-316).
const group = (properties) => ({
	type: 'object',
	properties,
	required: Object.keys(properties),
	additionalProperties: false,
})
const text = { type: 'string' }
const companyType = group({ phone: text, constructor: text })
const company = { phone: '01234', constructor: 'Smith Ltd' }

function siteWithEntries() {
	const { db, admin, get, save } = site()
	const sent = (id, type, value) => ({
		id,
		type: JSON.stringify(type),
		value: JSON.stringify(value),
		savedFrom: randomUUID(),
	})
	const add = (id, type, value) => admin.adminSiteData.add(sent(id, type, value))
	const saveAdded = (id, type, value, version = 1) =>
		admin.adminSiteData.saveAdded({
			...sent(id, type, value),
			version,
			newVersion: version + 1,
		})
	const remove = (id) => admin.adminSiteData.delete({ id })
	const page = (name, ...content) =>
		admin.adminPages.create({
			name,
			contentJson: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content }] }),
			savedFrom: randomUUID(),
			newVersion: 1,
		})
	return { db, admin, get, save, add, saveAdded, remove, page }
}
const words = (text, ...marks) => ({ type: 'text', text, marks })

test('an entry added has its own type, and is given to everyone as it was written', async () => {
	const { admin, get, add } = siteWithEntries()
	assert.deepEqual(await add('company', companyType, company), {
		id: 'company',
		label: 'company',
		help: null,
		type: JSON.stringify(companyType, null, 2),
		editedAs: 'json',
		text: JSON.stringify(company, null, 2),
		version: 1,
	})
	const { editedAs, text: shown } = await add('opening_hours', text, '9 to 5')
	assert.deepEqual({ editedAs, shown }, { editedAs: 'text', shown: '9 to 5' })
	assert.deepEqual(await get(), {
		siteTitle: 'My site',
		mainMenu: [],
		siteLogo: null,
		company,
		opening_hours: '9 to 5',
	})
	assert.deepEqual(
		(await admin.adminSiteData.list()).map(({ id }) => id),
		['siteTitle', 'mainMenu', 'siteLogo', 'company', 'opening_hours'],
	)
})

test('a value its type does not take, and a type that is not one, are refused with the place', async () => {
	const { get, add, saveAdded } = siteWithEntries()
	const refusals = [
		[companyType, { phone: 1, constructor: 'a' }, /phone: Instance type "number" is invalid/],
		[
			companyType,
			{ constructor: 'a' },
			/The value: Instance does not have required property "phone"/,
		],
		[{ type: 'array', items: text }, ['a', 2], /item 2: Instance type "number"/],
		[group({}), { nme: 1 }, /nme: Its type doesn't have this name\./],
		[{ type: 'strng' }, 'a', /type: /],
		[{ type: 'object', required: 'phone' }, {}, /required: /],
		[[], 'a', /The type isn't a JSON Schema/],
		[
			group({ a: { $ref: '#/definitions/none' } }),
			{ a: 1 },
			/The type can't be used: Unresolved \$ref/,
		],
	]
	for (const [type, value, message] of refusals)
		await assert.rejects(add('company', type, value), { code: 'BAD_REQUEST', message })
	await add('company', companyType, company)
	await assert.rejects(saveAdded('company', companyType, {}), { code: 'BAD_REQUEST' })
	assert.deepEqual((await get()).company, company)
})

test("an entry's name is one the platform's never has, and is used once", async () => {
	const { add } = siteWithEntries()
	for (const name of ['openingHours', 'siteTitle', '1st', 'a b', 'a.b', '', '__proto__'])
		await assert.rejects(add(name, text, 'a'), { code: 'BAD_REQUEST' }, name)
	await add('constructor', text, 'a')
	await assert.rejects(add('constructor', text, 'b'), {
		code: 'CONFLICT',
		message: "There's already an entry called constructor.",
	})
})

test("a logo is an uploaded picture's address, or none", async () => {
	const { save, get } = site()
	const address = `/uploads/${randomUUID()}`
	assert.deepEqual(await save('siteLogo', address), { text: address, version: 1 })
	assert.equal((await get()).siteLogo, address)
	const refused = {
		code: 'BAD_REQUEST',
		message: "The logo isn't an uploaded picture's address.",
	}
	for (const other of ['https://example.com/logo.svg', `${address}x`, address.toUpperCase(), ''])
		await assert.rejects(save('siteLogo', other, { version: 1, newVersion: 2 }), refused)
	assert.deepEqual(await save('siteLogo', null, { version: 1, newVersion: 2 }), {
		text: '',
		version: 2,
	})
})

test("every one of the platform's names has a capital, so an added one never meets it", () => {
	for (const id of siteDataEntryId.options) assert.match(id, /[A-Z]/)
})

test('an entry is saved in order, and one deleted since does not come back', async () => {
	const { get, add, saveAdded, remove } = siteWithEntries()
	await add('phone', text, '1')
	assert.equal((await saveAdded('phone', { type: 'number' }, 2)).version, 2)
	await assert.rejects(saveAdded('phone', text, '3'), { code: 'CONFLICT' })
	await remove('phone')
	await remove('phone')
	await assert.rejects(saveAdded('phone', text, '3', 2), { code: 'NOT_FOUND' })
	assert.deepEqual(await get(), { siteTitle: 'My site', mainMenu: [], siteLogo: null })
})

test('a change that takes away a value pages show is refused, naming them', async () => {
	const { get, add, saveAdded, remove, page } = siteWithEntries()
	await add('company', companyType, company)
	const link = { type: 'link', attrs: { href: 'tel:{{company.phone}}' } }
	await page('Contact', words('Ring us', link))
	await page('About', words('{{company.phone}} {{company.fone}}'))
	await page('Help', words('{{company.phone}}', { type: 'code' }))
	const refusal = (toDo) => ({
		code: 'BAD_REQUEST',
		message: `Pages use company.phone: “About”, “Contact”. Take it off them before you ${toDo}.`,
	})
	await assert.rejects(remove('company'), refusal('delete this'))
	await assert.rejects(saveAdded('company', {}, { constructor: 'a' }), refusal('save this'))
	await assert.rejects(saveAdded('company', {}, { phone: ['a'] }), refusal('save this'))
	await assert.rejects(saveAdded('company', {}, { phone: '' }), refusal('save this'))
	// The misspelt one had no value to take away.
	await saveAdded('company', companyType, { ...company, phone: '5' })
	assert.equal((await get()).company.phone, '5')
})

test("taking the logo away is refused while a page shows it, as an added entry's value is", async () => {
	const { get, save, page } = siteWithEntries()
	const address = `/uploads/${randomUUID()}`
	await save('siteLogo', address)
	const link = { type: 'link', attrs: { href: '{{siteLogo}}' } }
	await page('Press', words('Our logo', link))
	await assert.rejects(save('siteLogo', null, { version: 1, newVersion: 2 }), {
		code: 'BAD_REQUEST',
		message: 'Pages use siteLogo: “Press”. Take it off them before you save this.',
	})
	assert.equal((await get()).siteLogo, address)
})

test("a list a component's setting uses isn't taken away, and the setting and its pages are listed", async () => {
	const { admin, add, saveAdded, remove } = siteWithEntries()
	const component = '7a4c9e15-2d8b-4b36-8f07-c1e5a3d96b42'
	await add('team', { type: 'array' }, [{ name: 'Al' }])
	for (const name of ['About', 'Contact'])
		await admin.adminPages.create({
			name,
			contentJson: JSON.stringify({
				type: 'doc',
				content: [{ type: component, attrs: { team: '{{team}}' } }],
			}),
			savedFrom: randomUUID(),
			newVersion: 1,
		})
	await assert.rejects(remove('team'), {
		message: 'Pages use team: “About”, “Contact”. Take it off them before you delete this.',
	})
	assert.deepEqual(await admin.adminSiteData.settingUses(), [
		{ path: 'team', component, setting: 'team', pages: '“About”, “Contact”' },
	])
	// What the setting takes is the site's code's to say, so it's the browser that warns.
	await saveAdded('team', {}, 'Al')
})

test('a page that no longer uses a value lets it go', async () => {
	const { admin, add, remove, page } = siteWithEntries()
	await add('phone', text, '1')
	const { pageId } = await page('Contact', words('{{phone}}'))
	await assert.rejects(remove('phone'), { code: 'BAD_REQUEST' })
	await admin.adminPages.save({
		pageId,
		contentJson: '{"type":"doc","content":[{"type":"paragraph"}]}',
		version: 1,
		newVersion: 2,
		savedFrom: randomUUID(),
	})
	await remove('phone')
})

test('all entries together have a limit, as every page is sent them', async () => {
	const { add, saveAdded } = siteWithEntries()
	await add('one', text, 'a'.repeat(60_000))
	const tooMuch =
		/^TRPCError: All entries together would be 1\d\d,\d+ bytes\. They can be at most 100,000/
	await assert.rejects(add('two', text, 'a'.repeat(60_000)), tooMuch)
	await add('two', text, 'a')
	await assert.rejects(saveAdded('two', text, 'a'.repeat(60_000)), tooMuch)
})
