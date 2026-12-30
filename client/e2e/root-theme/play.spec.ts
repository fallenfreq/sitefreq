import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { css, finishFades } from '../helpers'
import { openThemeStates } from '../themeStatesPage'

// Root fades a floating box in and out (its rules for sf-is-entering and sf-is-leaving): played on
// the theme states page, a toast's look as it comes in comes off, so it fades in, and goes back on,
// so it fades out.

// From now on, the opacity each fade of the element at `selector` ends on. The browser says when one
// ends, so none is missed however few frames a slow machine draws of it.
const watchFades = (page: Page, selector: string) =>
	page.evaluate((selector) => {
		const fadedTo: number[] = []
		document.addEventListener('transitionend', ({ target, propertyName, elapsedTime }) => {
			if (!(target instanceof Element) || !target.matches(selector)) return
			if (propertyName === 'opacity' && elapsedTime > 0)
				fadedTo.push(Number(getComputedStyle(target).opacity))
		})
		Object.assign(window, { fadedTo })
	}, selector)
const fadedTo = (page: Page) =>
	page.evaluate(() => (window as unknown as { fadedTo: number[] }).fadedTo)

test('playing sf-is-entering fades a toast in, then out again', async ({ page }) => {
	await openThemeStates(page, null)
	const grid = page.getByRole('region', { name: 'Every state' })
	const toast = '[data-cell="sf-toast:sf-is-entering"] [role="status"]'
	await finishFades(page)
	expect(await css(page.locator(toast), 'opacity'), 'first transparent').toBe('0')
	await watchFades(page, toast)
	await grid.getByRole('button', { name: 'Play sf-is-entering' }).click()
	await expect
		.poll(() => fadedTo(page), { message: 'fades to shown, then to transparent' })
		.toEqual([1, 0])
})
