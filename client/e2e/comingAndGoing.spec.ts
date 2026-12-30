import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { box, openTests } from './helpers'

// Coming and going is the theme's (T-016): what appears wears sf-is-entering as it first shows, what
// goes wears sf-is-leaving until it has gone, and the theme draws both.

// From now on, the classes for coming and going each element of `selector` has worn, in order, with
// whether it was shown (not `display: none`) as it took them.
const watchComingAndGoing = (page: Page, selector: string) =>
	page.evaluate((selector) => {
		const seen: string[] = []
		new MutationObserver((changes) => {
			for (const { target } of changes) {
				if (!(target instanceof Element) || !target.matches(selector)) continue
				const worn = ['sf-is-entering', 'sf-is-leaving'].filter((name) =>
					target.classList.contains(name),
				)
				seen.push(
					`${worn.join(' ') || 'neither'}${getComputedStyle(target).display === 'none' ? ', hidden' : ''}`,
				)
			}
		}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] })
		Object.assign(window, { comingAndGoing: seen })
	}, selector)
const comingAndGoing = (page: Page) =>
	page.evaluate(() => (window as unknown as { comingAndGoing: string[] }).comingAndGoing)

// Opens the editor's menu, marked so it can be found once it has closed too.
const openMenu = async (page: Page) => {
	await page.getByRole('button', { name: 'Editor actions' }).click()
	const open = page.locator('.popover-box:popover-open')
	await expect(open).toBeVisible()
	await open.evaluate((el) => el.setAttribute('data-check', 'menu'))
	return page.locator('[data-check="menu"]')
}
// A click outside the menu, on the page's text.
const clickOutside = (page: Page) =>
	page.locator('#align-cluster-x-end-last').click({ position: { x: 5, y: 5 } })

test('a menu comes in as it opens and goes as it closes, closed by a click outside too', async ({
	page,
	themeClass,
}) => {
	await openTests(page, themeClass)
	await watchComingAndGoing(page, '.popover-box')
	const menu = await openMenu(page)
	await expect(menu).not.toHaveClass(/sf-is-entering/)
	const opening = await comingAndGoing(page)
	expect(opening[0], 'first drawn coming in').toBe('sf-is-entering, hidden')
	expect(opening.at(-1), 'then there').toBe('neither')

	await clickOutside(page)
	await expect(menu).toBeHidden()
	// Gone, it is no longer on its way out.
	await expect(menu).not.toHaveClass(/sf-is-leaving/)
	// Read from what it wore, as going takes only as long as the theme's fade.
	const going = (await comingAndGoing(page)).slice(opening.length)
	// It takes the class while still shown. The theme keeps it showing while it goes, where the
	// browser can: WebKit 26 hides it at once.
	expect(going[0], 'it took the class as it started going').toBe('sf-is-leaving')
	expect(going.at(-1), 'then neither, gone').toBe('neither, hidden')
})

test('the drag handle stays as it is through its wait, then goes to the toolbar', async ({
	page,
	themeClass,
}) => {
	await openTests(page, themeClass)
	const handle = page.locator('.floating-drag-handle-wrapper')
	const block = page.locator('.tiptap.page-document > *').nth(3)
	await block.scrollIntoViewIfNeeded()
	await block.hover({ position: { x: 5, y: 5 } })
	await expect
		.poll(async () => Math.round((await box(block)).top - (await box(handle)).bottom))
		.toBe(10)
	await watchComingAndGoing(page, '.floating-drag-handle-wrapper')

	// Off the page: the wait (2 s) lets the pointer reach it, so it's all there meanwhile, long after
	// any fade would have ended.
	await page.mouse.move(5, 5)
	await page.waitForTimeout(500)
	expect(Math.round((await box(block)).top - (await box(handle)).bottom), 'by its block').toBe(10)
	await expect(handle).toHaveCSS('opacity', '1')
	// With a block selected it moves to the toolbar's slot (T-327 decides how), coming and going
	// nowhere.
	await expect(handle).toHaveClass(/sf-is-contained/, { timeout: 3000 })
	await expect(handle).toHaveCount(1)
	expect(await comingAndGoing(page)).toEqual(['neither'])
})

test('with no motion, what goes is gone at once', async ({ page, themeClass }) => {
	await openTests(page, themeClass)
	// Every length is worked out from the base, so 0 turns all motion off.
	await page.addStyleTag({ content: '* { --sf-motion_duration: 0s !important; }' })
	const menu = await openMenu(page)
	await clickOutside(page)
	// Read straight away: waiting would let a fade end.
	expect(await menu.evaluate((el) => getComputedStyle(el).display)).toBe('none')
})
