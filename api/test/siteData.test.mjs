// From api/: pnpm test, which builds dist/ first: the calls are read from it.
import { drizzle } from 'drizzle-orm/d1'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createMemoryD1 } from '../dist/node/d1Memory.js'
import { appRouter } from '../dist/routes/appRouter.js'

// The site's saved data (T-304): what each entry takes, in the words an admin is told, and saving it.

const callerOf = (db, roles) =>
	appRouter.createCaller({
		db,
		session: { checkedUser: async () => (roles ? { roles } : null) },
	})
function site() {
	const db = drizzle(createMemoryD1())
	const admin = callerOf(db, ['admin'])
	const save = (id, value, order = {}) =>
		admin.adminSiteData.save({
			id,
			value,
			version: 0,
			newVersion: 1,
			savedFrom: randomUUID(),
			...order,
		})
	const get = () => callerOf(db, null).publicSiteData.get()
	return { db, admin, save, get }
}
const listed = async (admin, id) =>
	(await admin.adminSiteData.list()).find((entry) => entry.id === id)

test('a new site has a title and an empty menu, with nothing saved', async () => {
	const { admin, get } = site()
	assert.deepEqual(await get(), { siteTitle: 'My site', mainMenu: [] })
	assert.deepEqual(
		(await admin.adminSiteData.list()).map(({ help, ...entry }) => entry),
		[
			{ id: 'siteTitle', label: 'Site title', editedAs: 'text', text: 'My site', version: 0 },
			{ id: 'mainMenu', label: 'Main menu', editedAs: 'json', text: '[]', version: 0 },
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
	assert.deepEqual(await get(), { siteTitle: 'Ada & Co', mainMenu: menu })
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
	assert.deepEqual(await get(), { siteTitle: 'My site', mainMenu: [] })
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
