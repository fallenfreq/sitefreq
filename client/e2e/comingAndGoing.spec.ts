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

// From now on, how the first element of `selector` to open is drawn in its first frame open: whether
// it wears sf-is-entering, and whether anything on it is already moving. The browser works out an
// opening popover's look as it opens, so one that takes the class only after is first drawn without
// it, and the class arriving then starts a transition rather than being where one starts from.
// It's recorded in a frame after the popover opens, which can come after a check sees it open, so
// it's read with `expect.poll`.
const watchFirstFrameOpen = (page: Page, selector: string) =>
	page.evaluate((selector) => {
		const look = () => {
			const el = document.querySelector(`${selector}:popover-open`)
			if (!el) {
				requestAnimationFrame(look)
				return
			}
			Object.assign(window, {
				firstFrameOpen: {
					entering: el.classList.contains('sf-is-entering'),
					moving: el.getAnimations().length > 0,
				},
			})
		}
		requestAnimationFrame(look)
	}, selector)
const firstFrameOpen = (page: Page) =>
	page.evaluate(
		() =>
			(window as unknown as { firstFrameOpen?: { entering: boolean; moving: boolean } })
				.firstFrameOpen,
	)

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
	await watchFirstFrameOpen(page, '.popover-box')
	const menu = await openMenu(page)
	// Drawn as it comes in from its first frame, so the theme's transition runs as the class comes off.
	await expect
		.poll(() => firstFrameOpen(page), { message: 'first frame open' })
		.toEqual({
			entering: true,
			moving: false,
		})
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

// Opened from script rather than by a button of the browser's own (T-334).
test('a tooltip comes in as it opens and goes as it closes', async ({ page, themeClass }) => {
	await openTests(page, themeClass)
	await watchFirstFrameOpen(page, '[role="tooltip"]')
	await page.getByRole('button', { name: 'Code view' }).hover()
	// Found by its role and words once it has closed too.
	const tooltip = page.locator('[role="tooltip"]', { hasText: 'Code view' })
	await expect(tooltip).toBeVisible()
	await expect
		.poll(() => firstFrameOpen(page), { message: 'first frame open' })
		.toEqual({
			entering: true,
			moving: false,
		})
	await expect(tooltip).not.toHaveClass(/sf-is-entering/)

	await page.mouse.move(5, 500)
	await expect(tooltip).toBeHidden()
	await expect(tooltip).not.toHaveClass(/sf-is-leaving/)
})

// One handle, which goes where it is and comes where it's for when its block changes (T-327).
test('the drag handle goes where it is and comes where its block is', async ({
	page,
	themeClass,
}) => {
	await openTests(page, themeClass)
	const handle = page.locator('.floating-drag-handle-wrapper')
	const block = page.locator('.tiptap.page-document > *').nth(3)
	await block.scrollIntoViewIfNeeded()
	// It starts in the toolbar's slot, as the block above is selected.
	await page
		.locator('.tiptap.page-document > *')
		.nth(2)
		.click({ position: { x: 5, y: 5 } })
	await expect(handle).toHaveClass(/sf-is-contained/)
	await expect(handle).not.toHaveClass(/sf-is-entering|sf-is-leaving/)
	await watchComingAndGoing(page, '.floating-drag-handle-wrapper')
	const { left, top, width } = await box(block)
	await page.mouse.move(left + width / 2, top + 5)
	await page.mouse.move(left + width / 2 + 5, top + 5)
	await expect
		.poll(async () => Math.round(top - (await box(handle)).bottom), 'over its block')
		.toBe(10)
	await expect(handle).not.toHaveClass(/sf-is-entering|sf-is-leaving/)
	const coming = await comingAndGoing(page)
	// Went from the toolbar, then came over its block, and is there.
	expect(coming.indexOf('sf-is-leaving'), 'it went').toBeGreaterThanOrEqual(0)
	expect(coming.indexOf('sf-is-entering'), 'then came').toBeGreaterThan(
		coming.indexOf('sf-is-leaving'),
	)
	expect(coming.at(-1), 'and is there').toBe('neither')
	expect(
		coming.some((worn) => worn.endsWith('hidden')),
		'shown throughout',
	).toBe(false)

	// Away from it, not towards it, off the page: it goes to the toolbar's slot, as it's the selected
	// block's, with no wait but the theme's.
	const screen = page.viewportSize()?.width ?? 0
	await page.mouse.move(screen - 100, 5)
	await expect(handle).toHaveClass(/sf-is-contained/, { timeout: 1000 })
	await expect(handle).not.toHaveClass(/sf-is-entering|sf-is-leaving/)
	const going = (await comingAndGoing(page)).slice(coming.length)
	expect(going.indexOf('sf-is-leaving'), 'it went from its block').toBeGreaterThanOrEqual(0)
	expect(going.indexOf('sf-is-entering'), 'then came to the toolbar').toBeGreaterThan(
		going.indexOf('sf-is-leaving'),
	)
	expect(going.at(-1), 'and is there').toBe('neither')
	await expect(handle).toHaveCount(1)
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
