import type { Page } from '@playwright/test'
import { PROBLEM_REPORTS_PATH, type ProblemReport } from '@sitefreq/shared/problemReports'
import { expect, test } from './fixtures'
import { fakeReplies, moveTo, Refusal, steadyRequests, storedPage, type Reply } from './helpers'

// A bug in the browser is reported for the site's logs (T-301); a refusal or the server's own bug
// isn't. Watched as the page sends them, not as the server answers: the checks share one address, so
// its limit may refuse some, which the page never notices.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

// What the page sends as reports from now on.
function reportsSent(page: Page): ProblemReport[] {
	const sent: ProblemReport[] = []
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === PROBLEM_REPORTS_PATH)
			sent.push(request.postDataJSON())
	})
	return sent
}

async function openStored(page: Page, stored: Reply) {
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin, 'Pages.getBySlug': stored })
	await page.goto('/editor/stored')
}

test("a stored page the editor can't open is reported once, with what failed and where", async ({
	page,
}) => {
	const sent = reportsSent(page)
	// A block the site no longer has.
	await openStored(page, {
		pageId: 1,
		version: 1,
		...storedPage('stored', 'Stored', [{ type: 'noSuchBlock' }]),
	})
	await expect(page.getByText("This page can't be opened.")).toBeVisible()
	await expect.poll(() => sent.length).toBe(1)
	expect(sent[0]).toMatchObject({
		problem: "This page can't be opened",
		message: expect.stringContaining('noSuchBlock'),
		address: expect.stringMatching(/\/editor\/stored$/),
	})
	expect(sent[0]?.stack).not.toBe('')

	// Met again in the same page load: not sent again.
	await moveTo(page, '/')
	await moveTo(page, '/editor/stored')
	await expect(page.getByText("This page can't be opened.")).toBeVisible()
	await page.waitForTimeout(500)
	expect(sent).toHaveLength(1)
})

test("the server's own bug isn't reported from the browser: its log has it", async ({ page }) => {
	const sent = reportsSent(page)
	await openStored(page, new Refusal('INTERNAL_SERVER_ERROR', 'Internal Server Error'))
	await expect(page.getByText("This page couldn't be loaded.")).toBeVisible()
	await page.waitForTimeout(500)
	expect(sent).toEqual([])
})
