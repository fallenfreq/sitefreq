import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, steadyRequests, type Json, type Reply } from './helpers'

// A new site's design set up by the first admin to open it (T-181), when its deploy couldn't (T-361):
// what their page asks, sends and says. The server's side, and a whole setup, are the API's tests (api/test/designSetup.test.mjs):
// no check here can sign in, so the calls are faked, with the releases the checks' design is made of.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
const VERSION = 5

function file(variable: string): string {
	const path = process.env[variable]
	if (!path) throw new Error(`No ${variable}: globalSetup.ts sets it`)
	return readFileSync(path, 'utf8')
}
interface Design {
	releaseIds: string[]
	themeRows: {
		themeRows: { id: string; author: string | null; parentThemeId: string | null }[]
		releaseRows: { id: string; themeId: string; version: string; name: string }[]
	}
}
const design = (): Design => JSON.parse(file('SF_TEST_DESIGN')).input
const asJson = (value: unknown): Json => JSON.parse(JSON.stringify(value))

// The stamp of the test site's build, as its server reads it.
const buildStamp = async (page: Page) => (await page.request.get('/sitefreq-stamp.txt')).text()

// Each call to the design's router, with what it was sent, in order; and the code the page loaded.
function watch(replies: Record<string, Reply>, page: Page) {
	const calls: { call: string; input: Json }[] = []
	const loaded: string[] = []
	page.on('request', (request) => {
		const [, name] =
			/\/(platformInstall|stylesheetBuilder)-[^/]*\.js$/.exec(request.url()) ?? []
		if (name !== undefined) loaded.push(name)
	})
	const noted = Object.fromEntries(
		Object.entries(replies).map(([name, given]): [string, Reply] => [
			name,
			(address, input) => {
				calls.push({ call: name.replace('siteDesign.', ''), input })
				return typeof given === 'function' ? given(address, input) : given
			},
		]),
	)
	return { calls, loaded, replies: noted }
}

const settingUp = (page: Page) => page.getByText("Setting up the site's design…")
const pageStylesheet = (page: Page) =>
	page.locator('link[rel="stylesheet"][href="/styles/sf-system"]')
const setupFailed = (page: Page) =>
	page.getByRole('alert').filter({ hasText: "Setting up the site's design didn't finish" })

test("a new site's first admin visit turns its themes on, then builds its stylesheet and shows it", async ({
	page,
}) => {
	const stamp = await buildStamp(page)
	const input = design()
	const { themeRows, releaseRows } = input.themeRows
	// New until its themes are on. Root and Dark are there, from a setup that stopped.
	let on = false
	const { calls, loaded, replies } = watch(
		{
			'siteDesign.rebuildInput': () =>
				on
					? {
							state: 'due',
							version: VERSION + 1,
							buildStamp: stamp,
							input: asJson(input),
						}
					: { state: 'new', version: VERSION, buildStamp: stamp },
			'siteDesign.installState': (_, sent) => {
				const theme = themeRows.find(
					({ id }) =>
						typeof sent === 'object'
						&& sent !== null
						&& 'themeId' in sent
						&& id === sent['themeId'],
				)
				return asJson({
					version: VERSION,
					theme: {
						...theme,
						releases: releaseRows.filter(({ themeId }) => themeId === theme?.id),
					},
				})
			},
			'siteDesign.startDesign': () => {
				on = true
				return null
			},
			'siteDesign.storeStylesheet': null,
		},
		page,
	)
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin, ...replies })
	// None is stored until the page sends one. Held then, so what the page says meanwhile is read.
	let held = true
	await page.route('**/styles/sf-system', async (route) => {
		if (!calls.some(({ call }) => call === 'storeStylesheet'))
			return route.fulfill({
				status: 500,
				contentType: 'text/css',
				body: '/* none stored */',
			})
		await expect.poll(() => held).toBe(false)
		return route.fallback()
	})
	const shown = page.waitForRequest(
		(request) =>
			new URL(request.url()).pathname === '/styles/sf-system'
			&& calls.some(({ call }) => call === 'storeStylesheet'),
	)
	await page.goto('/')
	await shown
	await expect(settingUp(page)).toBeVisible()
	held = false
	expect(calls.map(({ call }) => call)).toEqual([
		'rebuildInput',
		'installState',
		'installState',
		'rebuildInput',
		'startDesign',
		'rebuildInput',
		'storeStylesheet',
	])
	// Root first, as the main theme, then Dark, as the dark one.
	expect(calls[4]?.input).toEqual({
		releaseIds: input.releaseIds.slice(0, 2),
		modes: { dark: releaseRows.find(({ name }) => name === 'Dark')?.themeId },
		madeFromVersion: VERSION,
		savedFrom: expect.any(String),
		stamp,
	})
	expect(new Set(loaded)).toEqual(new Set(['platformInstall', 'stylesheetBuilder']))
	await expect(settingUp(page)).toHaveCount(0)
	await expect(setupFailed(page)).toHaveCount(0)
	await expect(pageStylesheet(page)).toHaveCount(1)
	await expect
		.poll(() =>
			pageStylesheet(page).evaluate((link: HTMLLinkElement) => link.sheet?.cssRules.length),
		)
		.toBeGreaterThan(10)
})

test('it says what it is doing while it does it, and why it failed', async ({ page }) => {
	const stamp = await buildStamp(page)
	const { calls, replies } = watch(
		{
			'siteDesign.rebuildInput': { state: 'new', version: VERSION, buildStamp: stamp },
			'siteDesign.installState': { version: VERSION },
			'siteDesign.installTheme': new Refusal(
				'BAD_REQUEST',
				'This theme is too large to install',
			),
		},
		page,
	)
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin, ...replies })
	// Held at its first question about the themes, long enough to be read.
	let held = true
	await page.route('**/trpc/**installState**', async (route) => {
		await expect.poll(() => held).toBe(false)
		await route.fallback()
	})
	await page.goto('/')
	await expect(settingUp(page)).toBeVisible()
	held = false
	await expect(setupFailed(page)).toContainText('This theme is too large to install')
	await expect(settingUp(page)).toHaveCount(0)
	// Root was sent, off, and nothing turned on.
	const [sent, ...rest] = calls.filter(({ call }) => call === 'installTheme')
	expect(rest).toEqual([])
	expect(sent?.input).toMatchObject({
		madeFromVersion: VERSION,
		stamp,
		rows: { releaseRows: [{ name: 'Root', activationClass: 'theme-root' }] },
	})
	expect(calls.some(({ call }) => call === 'startDesign')).toBe(false)
})

test('a page from another release leaves a new site alone, and a visitor never loads the install', async ({
	page,
}) => {
	const { calls, loaded, replies } = watch(
		{ 'siteDesign.rebuildInput': { state: 'new', version: 1, buildStamp: 'another release' } },
		page,
	)
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin, ...replies })
	await page.goto('/')
	await expect.poll(() => calls.length).toBe(1)
	await page.waitForLoadState('networkidle')

	await page.unrouteAll({ behavior: 'wait' })
	await steadyRequests(page)
	await page.goto('/')
	await page.waitForLoadState('networkidle')

	expect(calls).toHaveLength(1)
	expect(loaded).toEqual([])
	await expect(settingUp(page)).toHaveCount(0)
})
