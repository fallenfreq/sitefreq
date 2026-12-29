import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { settle, steadyRequests } from './helpers'

// A fade restarted every frame where an element's colour comes from a fading parent's, so text
// finished fading at different times (T-174). Each element fades each colour once.

// From now on, how many times each element starts a fade of each property, the most of any;
// what matches `leaveOut` isn't counted.
const countFades = (page: Page, leaveOut = ':not(*)') =>
	page.evaluate((leaveOut) => {
		// By element, then by decoration and property: an element's ::before and ::after fade apart.
		const started = new Map<EventTarget, Map<string, number>>()
		addEventListener(
			'transitionrun',
			({ target, propertyName, pseudoElement }) => {
				if (!(target instanceof Element) || target.closest(leaveOut)) return
				const own = started.get(target) ?? new Map<string, number>()
				const what = `${pseudoElement} ${propertyName}`
				own.set(what, (own.get(what) ?? 0) + 1)
				started.set(target, own)
			},
			true,
		)
		Object.assign(window, {
			mostFadesStarted: () =>
				Math.max(0, ...[...started.values()].flatMap((own) => [...own.values()])),
		})
	}, leaveOut)
const mostFadesStarted = async (page: Page) => {
	await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
	return page.evaluate(() =>
		(window as unknown as { mostFadesStarted: () => number }).mostFadesStarted(),
	)
}

// Changed from another tab, so nothing here is pressed or hovered as well: pressing the switch
// changes its own look several times (hover, press, on), each a fade of its own.
test('a change of theme fades each colour once', async ({ page }) => {
	const open = async (tab: Page) => {
		await steadyRequests(tab)
		await tab.goto('/examples/code-page')
		await expect(tab.locator('main h1')).toHaveText('A page in code')
	}
	await open(page)
	// This tab's switch goes through two changes: its own state, then the theme.
	await countFades(page, '[role="switch"]')
	const other = await page.context().newPage()
	await open(other)
	await other.getByRole('switch', { name: 'Dark mode' }).click()
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeChecked()
	// The page's theme changes from the next frame, after the switch shows it.
	await settle(page)
	expect(await mostFadesStarted(page)).toBe(1)
})

test('hovering a row with a switch in it fades each colour once', async ({ page }) => {
	await steadyRequests(page)
	await page.goto('/editor')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	const row = page.getByRole('list').filter({ hasText: 'Dark mode' }).getByText('Dark mode')
	await expect(row).toBeVisible()
	await countFades(page)
	await row.hover()
	expect(await mostFadesStarted(page)).toBe(1)
})
