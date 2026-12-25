import { test as base } from '@playwright/test'

export interface ThemeOption {
	/** The theme class of the theme the page is checked under; null for the root theme. */
	themeClass: string | null
}

// Every check takes the theme from its project (playwright.config.ts).
export const test = base.extend<ThemeOption>({
	themeClass: [null, { option: true }],
	// A call still on its way as a check ends would fail outside any check, and stop the next from
	// running: what stands in for the server's answers goes first.
	page: async ({ page }, use) => {
		await use(page)
		// A check may have closed its page.
		if (!page.isClosed()) await page.unrouteAll({ behavior: 'ignoreErrors' })
	},
})
export { expect } from '@playwright/test'
