import { expect, test } from '../fixtures'
import { finishFades } from '../helpers'
import { openThemeStates, watchedStyles, watchStyles } from '../themeStatesPage'

// Root fades a floating box in and out (its rules for sf-is-entering and sf-is-leaving): played on
// the theme states page, a toast's look as it comes in comes off, so it fades in, and goes back on,
// so it fades out.

test('playing sf-is-entering fades a toast in, then out again', async ({ page }) => {
	await openThemeStates(page, null)
	const grid = page.getByRole('region', { name: 'Every state' })
	await finishFades(page)
	await watchStyles(page, '[data-cell="sf-toast:sf-is-entering"] [role="status"]', ['opacity'])
	await grid.getByRole('button', { name: 'Play sf-is-entering' }).click()
	await expect(async () => {
		const seen = (await watchedStyles(page)).map(([opacity]) => Number(opacity))
		const between = (value: number) => value > 0 && value < 1
		const shownAt = seen.indexOf(1)
		const lastShownAt = seen.lastIndexOf(1)
		expect(seen[0], 'first transparent').toBe(0)
		expect(shownAt, 'then shown').toBeGreaterThan(0)
		expect(seen.slice(0, shownAt).some(between), 'fading in').toBe(true)
		expect(seen.slice(lastShownAt).some(between), 'fading out').toBe(true)
		expect(seen.at(-1), 'then transparent again').toBe(0)
	}).toPass()
})
