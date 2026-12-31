import type { Page, Request } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, steadyRequests, type Json, type Reply } from './helpers'

// The rebuild after an update (T-201's "What's stored with the stylesheet"): an admin's page whose
// stored stylesheet another release built builds it from the design and sends it to be stored, with
// what the build warned about; one that stops is stored as stopped. Every admin page says what the
// stored stylesheet's build warned about, or why this release's build stopped (T-206).
// The server's side is the API's tests (api/test/stylesheetRebuild.test.mjs): no check here can
// sign in, so the calls are faked, with the design the stylesheet the checks use is built from.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
const VERSION = 7

function file(variable: string): string {
	const path = process.env[variable]
	if (!path) throw new Error(`No ${variable}: globalSetup.ts sets it`)
	return readFileSync(path, 'utf8')
}
const design = (): {
	input: { releaseIds: string[]; themeRows: { releaseRows: Record<string, Json>[] } }
} => JSON.parse(file('SF_TEST_DESIGN'))

// The stamp of the test site's build, as its server reads it.
const buildStamp = async (page: Page) => (await page.request.get('/sitefreq-stamp.txt')).text()

// The design to build from, sent by a server running the build with this stamp.
const due = (stamp: string, input: Json = design().input) => ({
	state: 'due',
	buildStamp: stamp,
	version: VERSION,
	input,
})

// Whether the page asked if a rebuild is due, what it sent to be stored, and whether it loaded the
// builder.
function watch(page: Page) {
	const asked: string[] = []
	const stored: Json[] = []
	const stopped: Json[] = []
	const builderLoaded: string[] = []
	page.on('request', (request: Request) => {
		const { pathname } = new URL(request.url())
		// A batch's calls are named in its address, their inputs in its body by place.
		if (pathname.includes('siteDesign.rebuildInput')) asked.push(pathname)
		const calls = pathname.replace('/trpc/', '').split(',')
		const inputOf = (call: string): Json | undefined => {
			const at = calls.indexOf(call)
			return at === -1 ? undefined : JSON.parse(request.postData() ?? '{}')[at]
		}
		const store = inputOf('siteDesign.storeStylesheet')
		if (store !== undefined) stored.push(store)
		const stop = inputOf('siteDesign.storeBuildStop')
		if (stop !== undefined) stopped.push(stop)
		if (/\/stylesheetBuilder-[^/]*\.js$/.test(pathname)) builderLoaded.push(pathname)
	})
	return { asked, stored, stopped, builderLoaded }
}

const updateFailed = (page: Page) =>
	page.getByRole('alert').filter({ hasText: "The site's stylesheet couldn't be updated" })
const buildStopped = (page: Page) =>
	page.getByRole('alert').filter({ hasText: "The site's stylesheet couldn't be built" })

async function openAsAdmin(page: Page, replies: Record<string, Reply>) {
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin, ...replies })
	await page.goto('/')
}

test("an admin's page builds the stylesheet another release built, and sends it with its stamp", async ({
	page,
}) => {
	const stamp = await buildStamp(page)
	const { stored, builderLoaded } = watch(page)
	const stylesheetAsked = page.waitForRequest(
		(request) => new URL(request.url()).pathname === '/styles/sf-system' && stored.length === 1,
	)
	const linkInPage = 'link[rel="stylesheet"][href="/styles/sf-system"]'
	await page.addInitScript((linkInPage) => {
		document.addEventListener('DOMContentLoaded', () =>
			Object.assign(window, { loadedWith: document.querySelector(linkInPage) }),
		)
	}, linkInPage)
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': null,
	})
	await expect.poll(() => stored.length).toBe(1)
	// The stylesheet, token list and what it says about themes the command builds from the same
	// design, byte for byte.
	expect(stored[0]).toEqual({
		json: {
			css: file('SF_TEST_STYLESHEET'),
			enabledTokens: JSON.parse(file('SF_TEST_ENABLED_TOKENS')),
			publishedThemes: JSON.parse(file('SF_TEST_PUBLISHED_THEMES')),
			warnings: { list: [], more: 0 },
			madeFromVersion: VERSION,
			savedFrom: expect.any(String),
			stamp,
		},
	})
	expect(builderLoaded).toHaveLength(1)
	// The page then shows the stored one, in place of the one it loaded with.
	await stylesheetAsked
	// Read together: both are in the page until the new one has loaded.
	await expect
		.poll(() =>
			page.locator(linkInPage).evaluateAll((links: HTMLLinkElement[]) =>
				links.map((link) => ({
					isNew: link !== (window as unknown as { loadedWith: Element }).loadedWith,
					hasLoaded: link.sheet !== null,
				})),
			),
		)
		.toEqual([{ isNew: true, hasLoaded: true }])
	await expect(updateFailed(page)).toHaveCount(0)
})

test('a page from another release and an up-to-date stylesheet build nothing; a visitor or a signed-in non-admin never asks', async ({
	page,
}) => {
	const { asked: askedAll, stored, builderLoaded } = watch(page)
	const asked = page.waitForRequest((request) =>
		request.url().includes('siteDesign.rebuildInput'),
	)
	await openAsAdmin(page, { 'siteDesign.rebuildInput': due('another release') })
	await asked
	await page.waitForLoadState('networkidle')

	await page.unrouteAll({ behavior: 'wait' })
	const askedAgain = page.waitForRequest((request) =>
		request.url().includes('siteDesign.rebuildInput'),
	)
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': { state: 'built', warnings: { list: [], more: 0 } },
	})
	await askedAgain
	await page.waitForLoadState('networkidle')

	await page.unrouteAll({ behavior: 'wait' })
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': { ...admin, roles: [] } })
	await page.goto('/')
	await page.waitForLoadState('networkidle')

	await page.unrouteAll({ behavior: 'wait' })
	await steadyRequests(page)
	await page.goto('/')
	await page.waitForLoadState('networkidle')

	// Only the two admin pages asked.
	expect(askedAll).toHaveLength(2)
	expect(stored).toEqual([])
	expect(builderLoaded).toEqual([])
	await expect(updateFailed(page)).toHaveCount(0)
})

test('a store refused as out of date says nothing; one that fails otherwise says so', async ({
	page,
}) => {
	const stamp = await buildStamp(page)
	const refused = page.waitForResponse((response) =>
		response.url().includes('siteDesign.storeStylesheet'),
	)
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': new Refusal(
			'CONFLICT',
			'The design was saved somewhere else after you opened it',
		),
	})
	await (await refused).finished()
	// Time for it to be said, were it going to be.
	await page.waitForTimeout(1000)
	await expect(updateFailed(page)).toHaveCount(0)

	await page.unrouteAll({ behavior: 'wait' })
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error'),
	})
	await expect(updateFailed(page)).toContainText('Something went wrong on our side.')
})

test("every admin page says that the stored stylesheet's build warned about something, or why this release's build stopped, and builds nothing", async ({
	page,
}) => {
	const { stored, builderLoaded } = watch(page)
	const warning = {
		themeId: '00000000-0000-4000-8000-0000000000a1',
		theme: 'Trial',
		outcome: 'kept',
		severity: 'warning',
		cause: 'This release of Sitefreq has no unit furlong',
		pieces: ['the token --sf-text-xl'],
		more: 2,
	}
	await openAsAdmin(page, {
		// Two stored, and three more not stored.
		'siteDesign.rebuildInput': {
			state: 'built',
			warnings: { list: [warning, warning], more: 3 },
		},
	})
	await expect(page.getByText("The site's themes have warnings.")).toBeVisible()

	await page.unrouteAll({ behavior: 'wait' })
	const why =
		'The stylesheet is 1001 KB: at most 1000 KB is stored: turn some themes off, then build it again'
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': { state: 'stopped', stop: { kind: 'tooLarge', why } },
	})
	await expect(buildStopped(page)).toContainText(
		`The site's stylesheet couldn't be built for this release, so visitors keep the one before: ${why}`,
	)
	// Time for a build to start, were it going to. Not the network going quiet: in WebKit, a read the
	// page cancels can stay open to Playwright.
	await page.waitForTimeout(1000)
	expect(stored).toEqual([])
	expect(builderLoaded).toEqual([])
	await expect(updateFailed(page)).toHaveCount(0)
})

test('a build that stops is stored as stopped, says why, and stores no stylesheet', async ({
	page,
}) => {
	const stamp = await buildStamp(page)
	const { stored, stopped } = watch(page)
	// The main theme's class can't be read.
	const { input } = design()
	// The main theme's release: the first that's on.
	const main = input.themeRows.releaseRows.find(({ id }) => id === input.releaseIds[0])
	if (!main) throw new Error('The design has no theme')
	main['activationClass'] = null
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp, input),
		'siteDesign.storeBuildStop': null,
	})
	await expect.poll(() => stopped.length).toBe(1)
	expect(stopped[0]).toEqual({
		json: {
			kind: 'mainThemeDamaged',
			why: expect.stringMatching(/^The main theme, Root, has no class that can be read/),
			madeFromVersion: VERSION,
			savedFrom: expect.any(String),
			stamp,
		},
	})
	await expect(buildStopped(page)).toContainText(
		"The site's stylesheet couldn't be built for this release, so visitors keep the one before: The main theme, Root, has no class",
	)
	expect(stored).toEqual([])
	await expect(updateFailed(page)).toHaveCount(0)
})
