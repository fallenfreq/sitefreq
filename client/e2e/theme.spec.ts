import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { box, css, finishFades, openTests, useTheme } from './helpers'
import { TEST_THEME_CLASS } from './testTheme'

// The test theme only proves something if it really differs from the root theme. If a token or
// rule it overrides is renamed in the seed, the override stops applying and this fails.

const measure = async (page: Page) => {
	const inset = await box(page.locator('#inset'))
	const onTheLine = await box(page.locator('#inset-first'))
	const divided = page.locator('#divide-card-twin > p').nth(1)
	return {
		gap: await css(page.locator('#hide-stack'), 'row-gap'),
		cardPadding: await css(page.locator('#divide-card'), 'padding-left'),
		pageMargin: Math.round(onTheLine.left - inset.left),
		font: await css(page.locator('#inset-first'), 'font-family'),
		lineHeight: await css(page.locator('#inset-first'), 'line-height'),
		divider: `${await css(divided, 'border-top-style')} ${await css(divided, 'box-shadow')}`,
	}
}

test('the test theme really differs from the root theme', async ({ page }) => {
	await openTests(page, null)
	const root = await measure(page)
	await useTheme(page, TEST_THEME_CLASS)
	const test = await measure(page)
	for (const key of Object.keys(root) as (keyof typeof root)[])
		expect.soft(test[key], `${key} differs`).not.toEqual(root[key])
})

// The main theme applies to the whole page and inside its class, so a section wearing it inside
// another theme looks as it would with no other theme on.
test("the root theme's class brings it back inside another theme", async ({ page }) => {
	await openTests(page, null)
	const root = await measure(page)
	await useTheme(page, TEST_THEME_CLASS)
	await page.locator('.page-content').evaluate((el) => el.classList.add('theme-root'))
	expect(await measure(page)).toEqual(root)
})

// A theme says whether it's light or dark, so the browser draws its own parts (scrollbars, form
// controls) to match: on the page, as its scrollbar follows `<html>`, and inside it, where a box
// wearing the main theme is light again on a dark page.
test('the browser draws its own parts light or dark, as the theme says', async ({ page }) => {
	await openTests(page, null)
	const scheme = (at: string) => css(page.locator(at), 'color-scheme')
	expect(await scheme('html')).toBe('light')
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await page.getByRole('switch', { name: 'Dark mode' }).click()
	await expect.poll(() => scheme('html'), 'the page dark').toBe('dark')
	await page.locator('.page-content').evaluate((el) => el.classList.add('theme-root'))
	expect(await scheme('.page-content'), 'Root inside it light').toBe('light')
})

// A theme's class on an element makes it look as it does with the theme on the whole page: what
// the page works out from tokens (its text and background, a line's colour from the text colour)
// is worked out again there, and the theme's own rules reach the element itself. A section starts
// as the page does; a box keeps its own fill.
for (const { what, themed, asOnThePage } of [
	{ what: 'a section', themed: '.page-content', asOnThePage: 'body' },
	{ what: 'a box', themed: '#themed-box', asOnThePage: '#themed-box' },
])
	test(`${what} wearing a theme looks as it does with the theme on the page`, async ({
		page,
	}) => {
		await openTests(page, null)
		// A card with lines between its items, copied outside the document: the editor puts back
		// any class added to the document's own boxes.
		await page.locator('#divide-card-twin').evaluate((card) => {
			const copy = card.cloneNode(true) as HTMLElement
			copy.id = 'themed-box'
			card.closest('.page-content')?.append(copy)
		})
		const colours = (start: string) =>
			page.evaluate(
				([start, themed]) => {
					const look = (el: Element | null) => {
						if (!el) throw new Error('not on the page')
						const s = getComputedStyle(el)
						return [
							'color',
							'background-color',
							'border-top-color',
							'box-shadow',
							'outline-color',
						]
							.map((property) => s.getPropertyValue(property))
							.join(' | ')
					}
					const inside = document.querySelector(themed)?.querySelectorAll('*') ?? []
					return {
						start: look(document.querySelector(start)),
						within: [...inside].map(look),
					}
				},
				[start, themed] as const,
			)
		const dark = (el: string, on: boolean) =>
			page.locator(el).evaluate((el, on) => el.classList.toggle('theme-dark', on), on)

		await dark('html', true)
		await finishFades(page)
		const onThePage = await colours(asOnThePage)
		await dark('html', false)
		await dark(themed, true)
		await finishFades(page)
		expect(await colours(themed)).toEqual(onThePage)
	})
