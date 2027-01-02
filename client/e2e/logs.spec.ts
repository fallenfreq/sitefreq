import { expect, test } from './fixtures'
import { fakeReplies, type Json } from './helpers'

// The Logs page (T-332). No check can sign in, so the admin's session and the server's answers are
// faked; api/test/logs.test.mjs has the server's, Cloudflare's reader among them.

const admin = { 'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] } }

const row = (n: number, more: Record<string, Json> = {}): Json => ({
	time: Date.UTC(2026, 11, 30, 12, 0, 60 - n),
	level: 'info',
	from: 'server',
	message: `Line ${n}`,
	address: `https://example.test/${n}`,
	...more,
})

test("a site whose logs aren't connected says so", async ({ page }) => {
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': { connected: false, why: 'not-connected' },
	})
	await page.goto('/admin/logs')
	await expect(page.getByText("The site isn't connected to its host.")).toBeVisible()
	await expect(page.getByRole('table')).toHaveCount(0)
})

test('a site without its key to its host leads to the Hosting page', async ({ page }) => {
	await fakeReplies(page, { ...admin, 'adminLogs.list': { connected: false, why: 'none' } })
	await page.goto('/admin/logs')
	await expect(page.getByText("The site's key to its host hasn't been added yet.")).toBeVisible()
	await page.getByRole('link', { name: 'Add the key on the Hosting page' }).click()
	await expect(page).toHaveURL(/\/admin\/hosting$/)
})

test('the rows show newest first, problems only at first, and older ones a page at a time', async ({
	page,
}) => {
	const asked: Json[] = []
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': (_, input) => {
			asked.push(input)
			const { problemsOnly, older } = input as { problemsOnly: boolean; older: string | null }
			if (problemsOnly)
				return {
					connected: true,
					rows: [
						row(1, {
							level: 'error',
							from: 'browser',
							message: 'Cannot read properties of undefined\nat drawCard',
						}),
						row(2, { level: 'warning', message: 'Sign-in not checked' }),
						row(3, {
							level: 'error',
							from: 'deployment',
							message: 'A deployment to live failed (main, 609b914)',
						}),
					],
					older: null,
				}
			return older
				? { connected: true, rows: [row(5)], older: null }
				: { connected: true, rows: [row(3), row(4)], older: 'id-4' }
		},
	})
	await page.goto('/admin/logs')
	const problems = page.getByRole('switch', { name: 'Problems only' })
	await expect(problems).toHaveAttribute('aria-checked', 'true')
	const rows = page.getByRole('row')
	// The header, then each entry.
	await expect(rows).toHaveCount(4)
	await expect(rows.nth(1).getByRole('cell')).toHaveText([
		/2026/,
		'Error',
		'Browser',
		'Cannot read properties of undefined\nat drawCard',
		'https://example.test/1',
	])
	await expect(rows.nth(2).getByRole('cell').nth(1)).toHaveText('Warning')
	await expect(rows.nth(3).getByRole('cell').nth(2)).toHaveText('Deployment')
	await expect(page.getByRole('button', { name: 'Show older' })).toHaveCount(0)

	await problems.click()
	await expect(rows.nth(1).getByRole('cell').nth(3)).toHaveText('Line 3')
	expect(asked.at(-1)).toEqual({ problemsOnly: false, older: null })
	await page.getByRole('button', { name: 'Show older' }).click()
	await expect(rows).toHaveCount(4)
	await expect(rows.nth(3).getByRole('cell').nth(3)).toHaveText('Line 5')
	expect(asked.at(-1)).toEqual({ problemsOnly: false, older: 'id-4' })
	await expect(page.getByRole('button', { name: 'Show older' })).toHaveCount(0)
})

test('a refused key says so, and where to replace it', async ({ page }) => {
	const refusal = "Cloudflare doesn't know the site's key: it may have been deleted"
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': { connected: false, why: 'refused', refusal, setInHost: false },
	})
	await page.goto('/admin/logs')
	await expect(page.getByText(`${refusal}.`)).toBeVisible()
	await expect(
		page.getByRole('link', { name: 'Replace the key on the Hosting page' }),
	).toBeVisible()
	await expect(page.getByRole('table')).toHaveCount(0)
})

test("one set in the hosting's settings is replaced there, with no link", async ({ page }) => {
	const refusal = "Cloudflare doesn't know the site's key: it may have been deleted"
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': { connected: false, why: 'refused', refusal, setInHost: true },
	})
	await page.goto('/admin/logs')
	await expect(page.getByText(`${refusal}. Replace it in the hosting's settings.`)).toBeVisible()
	await expect(page.getByRole('link', { name: /Hosting page/ })).toHaveCount(0)
})

test('a key refused on a later page says so in place of the list', async ({ page }) => {
	const refusal = "Cloudflare doesn't know the site's key: it may have been deleted"
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': (_, input) =>
			(input as { older: string | null }).older
				? { connected: false, why: 'refused', refusal, setInHost: false }
				: { connected: true, rows: [row(1)], older: 'id-1' },
	})
	await page.goto('/admin/logs')
	await page.getByRole('button', { name: 'Show older' }).click()
	await expect(page.getByText(`${refusal}.`)).toBeVisible()
	await expect(
		page.getByRole('link', { name: 'Replace the key on the Hosting page' }),
	).toBeVisible()
	await expect(page.getByRole('table')).toHaveCount(0)
})
