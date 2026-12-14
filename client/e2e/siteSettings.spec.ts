import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { fakeReplies, moveTo, steadyRequests, typeAtEnd, useTheme, type Json } from './helpers'

// What the platform does with a site's settings, on the test site with the settings each case
// names (test-site/src/settings.ts). A setting is read once, when the app starts, so each case
// loads its page with them.

/** Load `path` on the test site started with the settings named `settings`. */
async function openWith(page: Page, settings: string, path: string, themeClass: string | null) {
	await page.goto(`${path}?settings=${settings}`)
	await useTheme(page, themeClass)
}

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

// A setting the platform refuses stops startup: nothing is drawn, and the console says why. Each
// rule's message is checked in client/test/routes.test.mjs and pageComponents.test.mjs; here, that
// a site meets it as it starts.
test('a setting the platform refuses stops startup, saying why', async ({ page }) => {
	const cases: [settings: string, message: string | RegExp][] = [
		[
			'clashing-path',
			"The site's route /c/news starts with /c, which the platform's /c/:collectionSlug uses",
		],
		['clashing-name', `The site's route /old is named "admin", as the platform's /admin is`],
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
	]
	for (const [settings, message] of cases) {
		const errors: string[] = []
		const onError = (error: Error) => errors.push(error.message)
		page.on('pageerror', onError)
		await page.goto(`/?settings=${settings}`)
		await expect
			.poll(() => errors, settings)
			.toEqual([typeof message === 'string' ? message : expect.stringMatching(message)])
		await expect(page.locator('#app > *'), `${settings}: nothing drawn`).toHaveCount(0)
		page.off('pageerror', onError)
	}
})

// A site that gives nothing gets every default: the title "My site", the platform's nav with it
// as the brand, its plain footer, and the platform's own pages. With no home page, the home page
// says so, and an admin is offered one (docs/editor.md, "The home page").
test('a site with empty settings starts with the defaults', async ({ page, themeClass }) => {
	await steadyRequests(page)
	// No home page, whatever the test database holds.
	await fakeReplies(page, { 'Pages.getBySlug': null })
	await openWith(page, 'empty', '/', themeClass)
	await expect(page).toHaveTitle('My site')
	const nav = page.locator('.app-header nav')
	await expect(nav.getByRole('link', { name: 'My site' })).toHaveAttribute('href', '/')
	await expect(nav.getByRole('button', { name: 'Account' })).toBeVisible()
	await expect(nav.getByRole('link'), "the brand, no link of the site's").toHaveCount(1)
	await expect(page.locator('.app-footer')).toContainText('My site')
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
		await page.unrouteAll()
		await steadyRequests(page)
		// The home page faked too: the test server, which doesn't know who's faked, would refuse an
		// admin's read and sign them out.
		if (who) await fakeReplies(page, { 'session.get': who, 'Pages.getBySlug': null })
		await openWith(page, 'own-nav', path, themeClass)
	}
	const shows = (links: string[], who: string) =>
		expect(nav.getByRole('listitem'), who).toHaveText(['Home', ...links])

	await openAs(null, '/')
	await shows(['Log in'], 'a visitor')
	await expect(nav, 'one nav').toHaveCount(1)
	await expect(page.getByRole('button', { name: 'Account' }), "no platform's button").toHaveCount(
		0,
	)
	await openAs(admin, '/')
	await shows(['Account', 'Admin', 'Sign out'], 'an admin')
	await openAs(member, '/')
	await shows(['Account', 'Sign out'], 'signed in, not an admin')

	// Visited directly: a visitor is sent to sign in, coming back; a member without the role, to No
	// access.
	for (const path of ['/admin', '/account']) {
		const toSignIn = page.waitForRequest((request) => request.url().includes('/auth/login'))
		await openAs(null, path)
		const returnTo = new URL((await toSignIn).url()).searchParams.get('returnTo')
		expect(returnTo, `a visitor at ${path}`).toBe(`${path}?settings=own-nav`)
	}
	await openAs(member, '/admin')
	await expect(page, 'signed in, not an admin, at /admin').toHaveURL(/\/no-access$/)
})
