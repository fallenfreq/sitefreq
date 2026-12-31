import { expect, test } from './fixtures'
import { fakeReplies, Refusal, type Json } from './helpers'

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
	await fakeReplies(page, { ...admin, 'adminLogs.list': { connected: false } })
	await page.goto('/admin/logs')
	await expect(page.getByText("This site's logs aren't connected")).toBeVisible()
	await expect(page.getByRole('table')).toHaveCount(0)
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

test("a refused key shows the server's words", async ({ page }) => {
	await fakeReplies(page, {
		...admin,
		'adminLogs.list': new Refusal(
			'PRECONDITION_FAILED',
			"Cloudflare refused the site's logs key: it may have been deleted",
		),
	})
	await page.goto('/admin/logs')
	await expect(page.getByRole('alert')).toContainText(
		"Cloudflare refused the site's logs key: it may have been deleted",
	)
	await expect(page.getByText("This list couldn't be loaded.")).toBeVisible()
})
