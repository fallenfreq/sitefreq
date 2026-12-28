import { expect, test } from './fixtures'

// A site's first page, drawn by the platform's packed code from its server, with nothing faked:
// the outside-site check runs it against test-site's copy outside the repo
// (playwright.outside.config.ts), where a file left out of a pack shows; the other checks run it
// against test-site.

test("a site's first page draws, with the platform's stylesheet, icons and named dark mode switch", async ({
	page,
}) => {
	const errors: string[] = []
	page.on('pageerror', (error) => errors.push(error.message))
	page.on('console', (message) => {
		// WebKit on Linux says it doesn't know this part of the page's viewport tag, and goes on.
		if (message.text().includes('"interactive-widget" not recognized')) return
		if (message.type() === 'error') errors.push(message.text())
	})
	const stylesheet = page.waitForResponse((response) =>
		new URL(response.url()).pathname.startsWith('/styles/sf-system'),
	)
	await page.goto('/')

	expect((await stylesheet).ok()).toBe(true)
	await expect(page.getByRole('navigation').first()).toBeVisible()
	await expect(page.getByRole('main')).toBeVisible()
	// The switch's name is passed by its parent, which a client built without `NODE_ENV=production`
	// drops, as SfSwitch's template starts with a comment: this guards the build only while it does
	// (T-298).
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeVisible()
	// The nav's icons ask for the font. (`document.fonts.check` says yes for a font no rule names.)
	const iconFont = () =>
		page.evaluate(() =>
			[...document.fonts]
				.filter((font) => font.family.replaceAll('"', '') === 'Material Symbols Rounded')
				.map((font) => font.status),
		)
	await expect.poll(iconFont).toContain('loaded')
	expect(errors).toEqual([])
})

// A site's own call, joined to the platform's by its server, reading its own table: tRPC answers 404
// for a call the server hasn't got, and 500 when the call fails (a missing table among them).
test("a site's own call answers, from its own table", async ({ page }) => {
	const answer = await page.request.get('/trpc/testSite.notes.list')
	expect(answer.status()).toBe(200)
})
