import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { codeView, openCodeView, openTests, sidewaysScrollIn } from './helpers'

// The code box with scrollbars drawn beside its code, as most browsers outside a Mac draw them:
// headless browsers hide scrollbars unless asked not to.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

test('with its scrollbars shown, the sideways one scrolls the code, under the numbers too, and the cursor stays', async ({
	page,
}) => {
	// Scrollbars that take room, as Windows and Linux draw them (a Mac's float over the content).
	await page.addStyleTag({
		content:
			'* { scrollbar-color: auto !important } ::-webkit-scrollbar { width: 12px; height: 12px } ::-webkit-scrollbar-thumb { background: grey }',
	})
	await openCodeView(page, `<p>${'A long paragraph. '.repeat(30)}</p>`)
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await page.getByRole('button', { name: 'Show scrollbars' }).click()
	await page.keyboard.press('Escape')
	const box = codeView(page)
	const cursor = () =>
		box.evaluate((box) => (box as TiptapEditorHTMLElement).editor!.state.selection.head)
	const before = await cursor()
	const area = await sidewaysScrollIn(box)
	if (!area) throw new Error('its code scrolls')
	test.skip(
		area.barHeight === 0,
		'this browser draws its scrollbars over the code, only while scrolling',
	)
	const y = area.bottom - area.barHeight / 2
	const scrolled = async () => (await sidewaysScrollIn(box))?.scrolled ?? 0

	// Dragged from its start, under the numbers.
	await page.mouse.move(area.left + 6, y)
	await page.mouse.down()
	await page.mouse.move(area.left + 200, y, { steps: 5 })
	await page.mouse.up()
	const dragged = await scrolled()
	expect(dragged, 'the code scrolled').toBeGreaterThan(0)
	expect(await cursor(), 'the cursor stayed').toBe(before)

	// Pressed along its track, past the code's start: it pages along.
	await page.mouse.click(area.right - 30, y)
	await expect.poll(scrolled, 'the code scrolled on').toBeGreaterThan(dragged)
	expect(await cursor(), 'the cursor stayed').toBe(before)
})
