import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { expect, test } from './fixtures'
import { finishFades } from './helpers'
import { openThemeStates, watchedStyles, watchStyles } from './themeStatesPage'

// The theme states page (/admin/themes/states): every element marker and state, side by side, as
// the themes on the page draw them.

const current = VOCABULARY.filter((entry) => !entry.deprecated)

test('it shows a row for every element marker and a column for every state', async ({
	page,
	themeClass,
}) => {
	await openThemeStates(page, themeClass)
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
	await openThemeStates(page, themeClass)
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
	await openThemeStates(page, themeClass)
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

test('the grid stays where it is while contrast is measured', async ({ page, themeClass }) => {
	await openThemeStates(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	const answer = (column: string) =>
		grid.locator(`[data-cell="sf-button:${column}"]`).getByText(/^✓ [\d.]+:1$/)
	await expect(answer('rest')).toBeVisible()
	// Each height on the page the grid is drawn at, noted as the page changes: measuring can be over
	// within a frame or two.
	await grid.evaluate((el) => {
		const heights = new Set<number>()
		const note = () => heights.add(Math.round(el.getBoundingClientRect().top + scrollY))
		note()
		new MutationObserver(note).observe(document.body, {
			subtree: true,
			childList: true,
			characterData: true,
		})
		Object.assign(window, { heights })
	})
	await grid.locator('[data-cell="sf-button:focus"]').scrollIntoViewIfNeeded()
	await expect(answer('focus')).toBeVisible()
	const heights = await page.evaluate(() => [
		...(window as unknown as { heights: Set<number> }).heights,
	])
	expect(heights, 'where the grid was drawn').toHaveLength(1)
})

test('playing a column takes its look off and puts it back on', async ({ page, themeClass }) => {
	await openThemeStates(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	const sample = (column: string) => `[data-cell="sf-button:${column}"] a`
	const colours = ['background-color', 'color']
	const look = (column: string) =>
		page
			.locator(sample(column))
			.evaluate(
				(el, colours) => colours.map((name) => getComputedStyle(el).getPropertyValue(name)),
				colours,
			)
	await finishFades(page)
	const rest = await look('rest')
	const selected = await look('sf-on-selected')
	expect(selected, 'selected looks different from at rest').not.toEqual(rest)

	await watchStyles(page, sample('sf-on-selected'), colours)
	await grid.getByRole('button', { name: 'Play sf-on-selected' }).click()
	await expect(async () => {
		const seen = (await watchedStyles(page)).map((now) => now.join())
		const offAt = seen.indexOf(rest.join())
		expect(offAt, 'it took the look off').toBeGreaterThan(0)
		expect(seen.slice(offAt).at(-1), 'then put it back on').toBe(selected.join())
	}).toPass()
})

test('in states together, playing a column takes its look off over the row’s state and back', async ({
	page,
	themeClass,
}) => {
	await openThemeStates(page, themeClass)
	await page.getByLabel('States together, for').selectOption({ label: 'sf-button' })
	const pairs = page.getByRole('region', { name: 'sf-button: states together' })
	const colours = ['background-color', 'color']
	const look = (selector: string) =>
		page
			.locator(selector)
			.evaluate(
				(el, colours) => colours.map((name) => getComputedStyle(el).getPropertyValue(name)),
				colours,
			)
	const pair = '[data-cell="pair:sf-on-hover:sf-on-selected"] a'
	await finishFades(page)
	const hovered = await look('[data-cell="sf-button:sf-on-hover"] a')
	const together = await look(pair)
	expect(together, 'selected over hovered looks different from hovered').not.toEqual(hovered)

	await watchStyles(page, pair, colours)
	await pairs.getByRole('button', { name: 'Play sf-on-selected' }).click()
	await expect(async () => {
		const seen = (await watchedStyles(page)).map((now) => now.join())
		const offAt = seen.indexOf(hovered.join())
		expect(offAt, 'it took the column’s look off, leaving the row’s').toBeGreaterThan(0)
		expect(seen.slice(offAt).at(-1), 'then put it back on').toBe(together.join())
	}).toPass()
})

test('while a column plays, what its cells say about it stays', async ({ page, themeClass }) => {
	await openThemeStates(page, themeClass)
	const grid = page.getByRole('region', { name: 'Every state' })
	// Each frame: whether the disabled column's button is drawn enabled (its look off, mid-play),
	// and whether the link beside it, which can't be disabled, still says so.
	await page.evaluate(() => {
		const seen: string[] = []
		const look = () => {
			const button = document.querySelector('[data-cell="button:sf-on-disabled"] button')
			const link = document.querySelector('[data-cell="a:sf-on-disabled"]')
			const now = `${button?.matches(':disabled') ? 'disabled' : 'enabled'}, ${
				link?.textContent?.includes('Only a form control can be disabled')
					? 'says so'
					: 'silent'
			}`
			if (seen.at(-1) !== now) seen.push(now)
			requestAnimationFrame(look)
		}
		requestAnimationFrame(look)
		Object.assign(window, { notes: seen })
	})
	await grid.getByRole('button', { name: 'Play sf-on-disabled' }).click()
	await expect(async () => {
		const seen = await page.evaluate(() => (window as unknown as { notes: string[] }).notes)
		expect(seen).toEqual(['disabled, says so', 'enabled, says so', 'disabled, says so'])
	}).toPass()
})
