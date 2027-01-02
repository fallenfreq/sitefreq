import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { fakeReplies, Refusal, type Json, type Reply } from './helpers'

// The Hosting page (T-351). No check can sign in, so the admin's session and the server's answers are
// faked; api/test/hosting.test.mjs has the server's, Cloudflare's check among them.

const words = {
	host: 'Cloudflare',
	uses: "reading its logs, and sending email through Cloudflare once that's turned on",
	keySetting: 'CLOUDFLARE_RUNTIME_TOKEN',
}
const keyPage = 'https://dash.cloudflare.com/?to=/:account/api-tokens&name=Sitefreq%3A%20somefreq'

/** The page open, on a server that keeps a saved key. `saved` has each key sent. */
async function openHosting(page: Page, state: string, more: Record<string, Reply> = {}) {
	const kept = { state }
	const saved: Json[] = []
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminHosting.get': () => ({
			state: kept.state,
			missing: kept.state === 'host-missing' ? ['CLOUDFLARE_ACCOUNT_ID'] : [],
			words,
			keyEnd: kept.state === 'saved' || kept.state === 'host' ? 'c119' : null,
			keyPage: kept.state === 'none' || kept.state === 'saved' ? keyPage : null,
		}),
		'adminHosting.saveKey': (_, input) => {
			saved.push(input)
			kept.state = 'saved'
			return null
		},
		...more,
	})
	await page.goto('/admin/hosting')
	return saved
}

const keyBox = (page: Page) => page.getByRole('textbox', { name: 'Key', exact: true })

test('a key is added from the filled-in link, then shown by its end', async ({ page }) => {
	const saved = await openHosting(page, 'none')
	await expect(page.getByRole('heading', { name: 'Cloudflare key' })).toBeVisible()
	await expect(page.getByText('None yet')).toBeVisible()
	await page.getByRole('button', { name: 'Add', exact: true }).click()
	const link = page.getByRole('link', { name: 'Make the key on Cloudflare' })
	await expect(link).toHaveAttribute('href', keyPage)
	await expect(link).toHaveAttribute('target', '_blank')
	await keyBox(page).fill('pasted key')
	await page.getByRole('button', { name: 'Save' }).click()
	await expect(page.getByText('••••c119', { exact: true })).toBeVisible()
	await expect(page.getByRole('button', { name: 'Replace' })).toBeVisible()
	expect(saved).toEqual([{ key: 'pasted key' }])
})

test('a key the host refuses is said in the form, which stays open', async ({ page }) => {
	await openHosting(page, 'none', {
		'adminHosting.saveKey': () =>
			new Refusal('PRECONDITION_FAILED', "Cloudflare doesn't know this key."),
	})
	await page.getByRole('button', { name: 'Add', exact: true }).click()
	await keyBox(page).fill('wrong key')
	await page.getByRole('button', { name: 'Save' }).click()
	await expect(page.getByRole('alert')).toHaveText("Cloudflare doesn't know this key.")
	await expect(keyBox(page)).toBeVisible()
})

test("a key set in the hosting's settings is shown by its end, as changed there, with nothing to change here", async ({
	page,
}) => {
	await openHosting(page, 'host')
	await expect(page.getByText('••••c119', { exact: true })).toBeVisible()
	await expect(
		page.getByText(
			"Set in Cloudflare's settings as CLOUDFLARE_RUNTIME_TOKEN, and changed there",
		),
	).toBeVisible()
	await expect(page.getByRole('button', { name: /^(Add|Replace|Change)$/ })).toHaveCount(0)
	await expect(page.getByRole('link', { name: 'Make the key on Cloudflare' })).toHaveCount(0)
})

test("one set there in part says what's missing", async ({ page }) => {
	await openHosting(page, 'host-missing')
	await expect(page.getByText("Set in part in Cloudflare's settings")).toBeVisible()
	await expect(page.getByText('Missing there: CLOUDFLARE_ACCOUNT_ID')).toBeVisible()
})

test("a site not connected to its host says so, and where it's connected", async ({ page }) => {
	await openHosting(page, 'not-connected')
	await expect(page.getByText("This site isn't connected to its host")).toBeVisible()
	await expect(keyBox(page)).toHaveCount(0)
})
