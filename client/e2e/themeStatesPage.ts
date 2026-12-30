import type { Page } from '@playwright/test'
import { fakeReplies, steadyRequests, useTheme } from './helpers'

// The theme states page (/admin/themes/states), for its checks and the root theme's.

const admin = { name: 'Admin', email: 'admin@example.test', roles: ['admin'] }

/** Opens the page as an admin: no check can sign in, so the admin's session is faked. */
export async function openThemeStates(page: Page, themeClass: string | null): Promise<void> {
	await steadyRequests(page)
	await fakeReplies(page, { 'session.get': admin })
	await page.goto('/admin/themes/states')
	await page.getByRole('heading', { name: 'Every state' }).waitFor()
	await useTheme(page, themeClass)
}

/**
 * From now on, the computed `properties` of the element at `selector`, each frame it changes: what
 * a play draws, which comes and goes faster than a check can poll. Looked up again each frame.
 */
export const watchStyles = (page: Page, selector: string, properties: readonly string[]) =>
	page.evaluate(
		({ selector, properties }) => {
			const seen: string[][] = []
			const look = () => {
				const el = document.querySelector(selector)
				if (el) {
					const style = getComputedStyle(el)
					const now = properties.map((name) => style.getPropertyValue(name))
					if (seen.at(-1)?.join() !== now.join()) seen.push(now)
				}
				requestAnimationFrame(look)
			}
			requestAnimationFrame(look)
			Object.assign(window, { watchedStyles: seen })
		},
		{ selector, properties },
	)

export const watchedStyles = (page: Page) =>
	page.evaluate(() => (window as unknown as { watchedStyles: string[][] }).watchedStyles)
