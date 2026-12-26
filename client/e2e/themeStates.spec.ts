import type { Page } from '@playwright/test'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { expect, test } from './fixtures'
import { fakeReplies, finishFades, steadyRequests, useTheme } from './helpers'

// The theme states page (/admin/themes/states): every element marker and state, side by side, as
// the themes on the page draw them. No check here can sign in, so the admin's session is faked.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

async function openAsAdmin(page: Page, themeClass: string | null) {
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin })
	await page.goto('/admin/themes/states')
	await page.getByRole('heading', { name: 'Every state' }).waitFor()
	await useTheme(page, themeClass)
}

const current = VOCABULARY.filter((entry) => !entry.deprecated)

test('it shows a row for every element marker and a column for every state', async ({
	page,
	themeClass,
}) => {
	await openAsAdmin(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	for (const { name } of current.filter(({ kind, name }) => kind === 'element' && name !== 'sf'))
		await expect(grid.getByText(name, { exact: true }), name).toBeVisible()
	await expect(grid.getByText('button.sf', { exact: true })).toBeVisible()
	for (const { name } of current.filter(({ kind }) => kind === 'state' || kind === 'context'))
		await expect(grid.getByText(name, { exact: true }), name).toBeVisible()
	await expect(grid.getByText('Keyboard focus', { exact: true })).toBeVisible()
})

test('a button shown hovered looks as one the pointer is over, and its text gets a contrast number', async ({
	page,
	themeClass,
}) => {
	await openAsAdmin(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	const rowOf = (column: string) => grid.locator(`[data-cell="sf-button:${column}"]`)
	const look = (column: string) =>
		rowOf(column)
			.getByRole('link', { name: 'A call to action' })
			.evaluate((el) => {
				const style = getComputedStyle(el)
				return [style.backgroundColor, style.color, style.boxShadow, style.outlineStyle]
			})
	await finishFades(page)
	const shown = await look('sf-on-hover')
	await rowOf('rest').getByRole('link').hover()
	await finishFades(page)
	expect(await look('rest')).toEqual(shown)
	await expect(rowOf('rest').getByText(/^✓ [\d.]+:1$/)).toBeVisible()
})

test('the grid scrolls in its own box, and a cell scrolled into view there gets a contrast number', async ({
	page,
	themeClass,
}) => {
	await openAsAdmin(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	const lastCell = grid.locator('[data-cell="sf-button:focus"]')
	await expect(lastCell.getByText('Not checked yet')).toBeVisible()
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
		),
	).toBe(true)
	await lastCell.scrollIntoViewIfNeeded()
	await expect(lastCell.getByText(/^✓ [\d.]+:1$/)).toBeVisible()
})
