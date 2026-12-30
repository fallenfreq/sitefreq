import type { Page } from '@playwright/test'
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import { expect, test } from './fixtures'
import {
	fakeReplies,
	moveTo,
	steadyRequests,
	storedPage,
	typeAtEnd,
	useDefaultFrame,
	useTheme,
	type Json,
} from './helpers'

// What the platform does with a site's settings, on the test site with the settings each case
// names (test-site/src/settings.ts). A setting is read once, when the app starts, so each case
// loads its page with them.

/** Load `path` on the test site started with the settings named `settings`. */
async function openWith(page: Page, settings: string, path: string, themeClass: string | null) {
	await page.goto(`${path}?settings=${settings}`)
	await useTheme(page, themeClass)
}

// The test site's own navs (test-site/src/settings.ts, 'own-navs').
const OWN_NAV = '1c4e7a92-3b5d-4f60-8a71-5d2e9c0b6f38'
const ICON_NAV = '92b0d5f7-6e1a-4c83-b4d9-7a3f1e8c2056'

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

// A setting the platform refuses stops startup: the app draws nothing, the site's page says it
// couldn't load (docs/sites.md, "Its page"), and the console says why. Each
// rule's message is checked in client/test/routes.test.mjs, pageComponents.test.mjs and
// keybindings.test.mjs; here, that a site meets it as it starts.
test('a setting the platform refuses stops startup, saying why', async ({ page }) => {
	const cases: [settings: string, message: string | RegExp][] = [
		[
			'clashing-path',
			"The site's route /c/news starts with /c, which the platform's /c/:collectionSlug uses",
		],
		[
			'server-word',
			"The site's route /auth/help starts with /auth, which the platform's server answers",
		],
		[
			'clashing-name',
			`The site's route /old/page is named "admin", as the platform's /admin is`,
		],
		[
			'repeated-id',
			'The page components <layout-stack> and <site-stack> have the same ID, 535f350e-b2d6-4675-a371-cb582fee557c',
		],
		[
			'repeated-tag',
			'Two page components use the tag <layout-card>: IDs 1e4d245a-16ac-4e60-96e9-1cf4ff6e2b93 and c2b7e4a1-5d3f-4e8a-9b6c-0f1a2d3e4b5c',
		],
		[
			'tag-without-hyphen',
			"The page component <note> needs a hyphen in its tag (<site-note>), as HTML's own custom tags do, so the editor never reads it as a built-in block",
		],
		// It suggests a new UUID, different each time.
		[
			'not-a-uuid',
			/^The page component <site-note> needs a UUID as its ID \(\S+, say\), not "not-a-uuid-at-all", so it never takes the place of one of the editor's own blocks$/,
		],
		[
			'repeated-keys',
			'The site has two keybindings on Shift+Ctrl+K: change or remove one',
		],
	]
	for (const [settings, message] of cases) {
		const errors: string[] = []
		const onError = (error: Error) => errors.push(error.message)
		page.on('pageerror', onError)
		await page.goto(`/?settings=${settings}`)
		await expect
			.poll(() => errors, settings)
			.toEqual([typeof message === 'string' ? message : expect.stringMatching(message)])
		await expect(page.getByRole('main'), `${settings}: nothing drawn`).toHaveCount(0)
		await expect(
			page.getByText("This page couldn't load. Refresh to try again.", { exact: true }),
			`${settings}: the site's page says so`,
		).toHaveCount(1)
		page.off('pageerror', onError)
	}
})

/** Takes the site's saved data and default page frame out of each page the server answers, as when it
 * couldn't read them. */
const withoutSavedData = (page: Page) =>
	page.route('**/*', async (route) => {
		if (route.request().resourceType() !== 'document') return route.fallback()
		const answer = await route.fetch()
		const body = (await answer.text()).replace(
			/<script[^>]*id="sitefreq-(?:site-data|default-frame)"[^>]*>.*?<\/script>/gs,
			'',
		)
		return route.fulfill({ response: answer, body })
	})

// A new site that gives nothing gets every default: the title "My site", the platform's nav with it
// as the brand and no links, its plain footer, and the platform's own pages. A page that came without
// the site's saved data and default page frame asks for them. With no home page, the home page
// says so, and an admin is offered one (docs/editor.md, "The home page").
test('a site with empty settings starts with the defaults', async ({ page, themeClass }) => {
	await steadyRequests(page)
	// No home page, whatever the test database holds.
	await fakeReplies(page, {
		'Pages.getBySlug': null,
		'publicSiteData.get': JSON.stringify({ siteTitle: 'My site', mainMenu: [] }),
		'publicPages.defaultFrame': null,
	})
	await withoutSavedData(page)
	await openWith(page, 'empty', '/', themeClass)
	await expect(page).toHaveTitle('My site')
	const nav = page.getByRole('banner').getByRole('navigation')
	await expect(nav.getByRole('link', { name: 'My site' })).toHaveAttribute('href', '/')
	await expect(nav.getByRole('button', { name: 'Log in' })).toBeVisible()
	await expect(nav.getByRole('link'), "the brand, no link of the site's").toHaveCount(1)
	await expect(page.getByRole('contentinfo')).toContainText('My site')
	await expect(page.getByText('Nothing here yet.')).toBeVisible()
	await expect(page.getByText('Create a page named'), 'a visitor').toHaveCount(0)

	// The platform's own pages, as an admin.
	await fakeReplies(page, {
		'session.get': admin,
		'Pages.getBySlug': null,
		'Tags.getBySlug': { tagId: 1, name: 'A collection', slug: 'test', published: true },
		'Pages.listByCollection': [{ slug: 'listed', name: 'A listed page', imageUrl: null }],
		// The pages list's calls, so the real server, which doesn't know the faked admin, never
		// refuses one and signs them out.
		'adminPages.list': [],
		'adminTags.list': [],
		listTagAssignments: [],
	})
	let madeName: string | null = null
	await page.route(
		(url) => url.pathname.includes('adminPages.create'),
		(route) => {
			madeName = route.request().postDataJSON()[0].json.name
			return route.fulfill({
				json: [{ result: { data: { json: { pageId: 1, slug: 'home', version: 1 } } } }],
			})
		},
	)
	await openWith(page, 'empty', '/c/test', themeClass)
	await expect(page.getByText('A listed page'), 'a collection').toBeVisible()
	await moveTo(page, '/admin/pages')
	await expect(page.getByText('No pages found.'), 'the pages list').toBeVisible()

	// The home page's offer leads to a save of a page named Home.
	await moveTo(page, '/')
	await page.getByRole('link', { name: 'Create a page named “Home”' }).click()
	await expect(page).toHaveURL(/\/editor$/)
	await typeAtEnd(page, 'Welcome.')
	await page.getByRole('button', { name: /^Save/ }).click()
	await page.getByRole('textbox', { name: 'Page name' }).fill('Home')
	await page.getByRole('button', { name: 'Submit' }).click()
	await expect(page).toHaveURL(/\/editor\/home$/)
	expect(madeName, 'the name saved').toBe('Home')
})

// A nav of the site's own draws the account links its own way; the platform adds no account button
// beside it. The links decide only what shows: the platform's pages still turn away whoever may not
// see them, visited directly (docs/sites.md, "Its settings").
test("a site's own nav shows the account links for who's signed in, and doesn't guard the pages", async ({
	page,
	themeClass,
}) => {
	const member = { name: 'Member', email: 'member@example.test', roles: [] }
	const nav = page.getByRole('navigation')
	/** Load `path` with the site's own nav, as `who` (null: a visitor, as the test server says). */
	const openAs = async (who: Json, path: string) => {
		await page.unrouteAll({ behavior: 'wait' })
		await steadyRequests(page)
		await useDefaultFrame(page, [{ type: OWN_NAV }, { type: FRAME_PAGE_ID }])
		// The home page faked too: the test server, which doesn't know who's faked, would refuse an
		// admin's read and sign them out.
		if (who) await fakeReplies(page, { 'session.get': who, 'Pages.getBySlug': null })
		await openWith(page, 'own-navs', path, themeClass)
	}
	const shows = (links: string[], who: string) =>
		expect(nav.getByRole('listitem'), who).toHaveText(['Home', ...links])

	await openAs(null, '/')
	await shows(['Log in'], 'a visitor')
	await expect(nav, 'one nav').toHaveCount(1)
	await expect(page.getByRole('button', { name: 'Log in' }), "no platform's button").toHaveCount(
		0,
	)
	await openAs(admin, '/')
	await shows(['Account', 'Admin', 'Sign out'], 'an admin')
	await openAs(member, '/')
	await shows(['Account', 'Sign out'], 'signed in, not an admin')

	// Visited directly: a visitor is sent to sign in, coming back (to /admin's first page, Pages); a
	// member without the role, to No access.
	// Loaded without a theme: the page leaves at once, so there's none to put on it.
	await page.unrouteAll({ behavior: 'wait' })
	await steadyRequests(page)
	for (const [path, back] of [
		['/admin', '/admin/pages'],
		['/account', '/account'],
	]) {
		const toSignIn = page.waitForRequest((request) => request.url().includes('/auth/login'))
		await page.goto(`${path}?settings=own-navs`)
		const returnTo = new URL((await toSignIn).url()).searchParams.get('returnTo')
		expect(returnTo, `a visitor at ${path}`).toBe(`${back}?settings=own-navs`)
		// There before the next is opened, or its going there interrupts it.
		await page.waitForURL((url) => url.pathname === '/auth/login')
	}
	await openAs(member, '/admin')
	await expect(page, 'signed in, not an admin, at /admin').toHaveURL(/\/no-access$/)
})

// An icon of the site's own that doesn't hide itself is hidden by the nav: a screen reader hears
// the link's title alone, not the count twice (navItems.ts, NavLink's icon).
test("a nav icon of the site's own isn't part of its link's name", async ({ page, themeClass }) => {
	await steadyRequests(page)
	await useDefaultFrame(page, [{ type: ICON_NAV }, { type: FRAME_PAGE_ID }])
	await openWith(page, 'own-navs', '/', themeClass)
	await page.getByRole('button', { name: 'Shop', exact: true }).click()
	const basket = page
		.getByRole('navigation')
		.getByRole('link', { name: 'Basket, 3 items', exact: true })
	await expect(basket).toBeVisible()
	await expect(basket, 'the icon is drawn').toContainText('3')
})

// A site's page component is a block like the platform's: the slash menu offers it and the
// breadcrumbs name it by its tag, and its setting, class, style and id are kept through a save,
// reopened from the saved JSON in the editor and on the page, and written back as the same HTML.
test("a site's page component is offered, named and kept like the platform's", async ({
	page,
	themeClass,
}) => {
	const stored = (contentJson: string) => ({
		pageId: 1,
		version: 1,
		...storedPage('stored', 'Stored', []),
		contentJson,
	})
	const open = async (contentJson: string, path: string) => {
		await page.unrouteAll({ behavior: 'wait' })
		await steadyRequests(page)
		await fakeReplies(page, { 'session.get': admin, 'Pages.getBySlug': stored(contentJson) })
		await openWith(page, 'own-component', path, themeClass)
	}
	const oneParagraph = JSON.stringify({
		type: 'doc',
		content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A paragraph.' }] }],
	})
	await open(oneParagraph, '/editor/stored')
	await typeAtEnd(page, ' /test')
	const menu = page.getByRole('listbox', { name: 'Commands' })
	await expect(menu.getByRole('option'), 'the slash menu').toHaveText(['test-note'])
	await page.keyboard.press('Enter')
	await expect(page.locator('.node-path button'), 'the breadcrumbs').toContainText(['test-note'])

	// Its setting and the page builder's class, style and id, written in the code view.
	const html =
		'<test-note tone="loud" class="sf-gap-sm" style="color: red" id="intro"><p>Inside.</p></test-note>'
	const codeView = page.getByRole('button', { name: 'Code view' })
	await codeView.click()
	await page.locator('.tiptap.page-document:visible').click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type(html)
	await codeView.click()
	let saved = ''
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) => {
			saved = route.request().postDataJSON()[0].json.contentJson
			return route.fulfill({ json: [{ result: { data: { json: { version: 2 } } } }] })
		},
	)
	await page.getByRole('button', { name: /^Save/ }).click()
	await expect.poll(() => saved, 'saved').not.toBe('')

	const note = page.locator('aside[data-tone]')
	const kept = async (where: string) => {
		await expect(note, where).toHaveAttribute('data-tone', 'loud')
		await expect(note, where).toHaveClass(/(^|\s)sf-gap-sm(\s|$)/)
		await expect(note, where).toHaveAttribute('style', 'color: red;')
		await expect(note, where).toHaveAttribute('id', 'intro')
		await expect(note, where).toContainText('Inside.')
	}
	await open(saved, '/editor/stored')
	await kept('reopened in the editor')
	await codeView.click()
	// The same block, its attributes in the order the editor writes them. An empty paragraph follows
	// it: TipTap's trailing node, as the page ends with a block that isn't a paragraph.
	await expect(
		page.locator('.tiptap.page-document:visible'),
		'written back as HTML',
	).toContainText(
		'<test-note class="sf-gap-sm" id="intro" tone="loud" style="color: red;"><p>Inside.</p></test-note>',
	)
	await open(saved, '/stored')
	await kept('on the page')
})

// A site's keybinding wins over the platform's on the same keys: the page isn't saved and no list
// is made. Its Ctrl+S leaves Cmd+S as Save. A held key runs it once. The message that it takes
// over is for whoever develops the site, so a built site has none (client/test/keybindings.test.mjs
// checks its words).
test("a site's keybinding runs in place of the platform's", async ({ page, themeClass }) => {
	await steadyRequests(page)
	const contentJson = JSON.stringify({
		type: 'doc',
		content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A paragraph.' }] }],
	})
	await fakeReplies(page, {
		'session.get': admin,
		'Pages.getBySlug': {
			pageId: 1,
			version: 1,
			...storedPage('stored', 'Stored', []),
			contentJson,
		},
	})
	let saves = 0
	await page.route(
		(url) => url.pathname.includes('adminPages.save'),
		(route) => {
			saves++
			return route.fulfill({ json: [{ result: { data: { json: { version: 2 } } } }] })
		},
	)
	await openWith(page, 'keybindings', '/editor/stored', themeClass)
	await typeAtEnd(page, ' Typed.')
	await expect(page.getByText("now runs this site's keybinding")).toHaveCount(0)

	await page.keyboard.press('ControlOrMeta+Shift+Digit8')
	await expect(page.getByText('Starred'), 'over Bullet list').toBeVisible()
	await expect(page.locator('.tiptap.page-document ul')).toHaveCount(0)

	await page.keyboard.down('Control')
	await page.keyboard.down('s')
	await page.keyboard.down('s')
	await page.keyboard.up('s')
	await page.keyboard.up('Control')
	// Shown again, a message counts (Printed 2).
	await expect(page.getByText('Printed'), 'over Save, once').toHaveText('Printed')

	await expect(
		page.getByRole('button', { name: 'Save', exact: true }),
		'not saved by it',
	).toBeVisible()

	await page.keyboard.press('Meta+s')
	await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
	expect(saves, 'only by Cmd+S').toBe(1)
	await expect(page.locator('.tiptap.page-document p').first()).toHaveText('A paragraph. Typed.')
})
