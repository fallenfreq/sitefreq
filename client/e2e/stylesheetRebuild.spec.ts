import type { Page, Request } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, steadyRequests, type Json, type Reply } from './helpers'

// The rebuild after an update (T-201's "What's stored with the stylesheet"): an admin's page whose
// stored stylesheet another release built builds it from the design and sends it to be stored.
// The server's side is the API's tests (api/test/stylesheetRebuild.test.mjs): no check here can
// sign in, so the calls are faked, with the design the stylesheet the checks use is built from.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }
const VERSION = 7

function file(variable: string): string {
	const path = process.env[variable]
	if (!path) throw new Error(`No ${variable}: globalSetup.ts sets it`)
	return readFileSync(path, 'utf8')
}
const design = (): { input: Json } => JSON.parse(file('SF_TEST_DESIGN'))

// The stamp of the test site's build, as its server reads it.
const buildStamp = async (page: Page) => (await page.request.get('/sitefreq-stamp.txt')).text()

// The design to build from, sent by a server running the build with this stamp.
const due = (stamp: string) => ({
	upToDate: false,
	buildStamp: stamp,
	version: VERSION,
	input: design().input,
})

// Whether the page asked if a rebuild is due, what it sent to be stored, and whether it loaded the
// builder.
function watch(page: Page) {
	const asked: string[] = []
	const stored: Json[] = []
	const builderLoaded: string[] = []
	page.on('request', (request: Request) => {
		const { pathname } = new URL(request.url())
		// A batch's calls are named in its address, their inputs in its body by place.
		if (pathname.includes('siteDesign.rebuildInput')) asked.push(pathname)
		const at = pathname.replace('/trpc/', '').split(',').indexOf('siteDesign.storeStylesheet')
		if (at !== -1) stored.push(JSON.parse(request.postData() ?? '{}')[at])
		if (/\/stylesheetBuilder-[^/]*\.js$/.test(pathname)) builderLoaded.push(pathname)
	})
	return { asked, stored, builderLoaded }
}

const updateFailed = (page: Page) =>
	page.getByRole('alert').filter({ hasText: "The site's stylesheet couldn't be updated" })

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
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': null,
	})
	await expect.poll(() => stored.length).toBe(1)
	// The stylesheet and token list the command builds from the same design, byte for byte.
	expect(stored[0]).toEqual({
		json: {
			css: file('SF_TEST_STYLESHEET'),
			enabledTokens: JSON.parse(file('SF_TEST_ENABLED_TOKENS')),
			madeFromVersion: VERSION,
			savedFrom: expect.any(String),
			stamp,
		},
	})
	expect(builderLoaded).toHaveLength(1)
	// The page then shows the stored one, in place of the one it loaded with.
	await stylesheetAsked
	const pageStylesheet = page.locator('link[rel="stylesheet"][href="/styles/sf-system"]')
	await expect(pageStylesheet).toHaveCount(1)
	await expect
		.poll(() => pageStylesheet.evaluate((link: HTMLLinkElement) => link.sheet !== null))
		.toBe(true)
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
	await openAsAdmin(page, { 'siteDesign.rebuildInput': { upToDate: true } })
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
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': new Refusal(
			'CONFLICT',
			'The design was saved somewhere else after you opened it',
		),
	})
	await page.waitForLoadState('networkidle')
	await expect(updateFailed(page)).toHaveCount(0)

	await page.unrouteAll({ behavior: 'wait' })
	await openAsAdmin(page, {
		'siteDesign.rebuildInput': due(stamp),
		'siteDesign.storeStylesheet': new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error'),
	})
	await expect(updateFailed(page)).toContainText('Something went wrong on our side.')
})
