import type { Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { finishFades, inRgb, nodePosition, openTests, selectBlock, settle } from './helpers'

// Warnings on the blocks (pageWarnings.ts), on the test page's "Warnings" cases. Each block a rule
// names is marked; its Attributes panel lists why; the breadcrumbs and the top bar's count find it,
// each in the colour of what they point to.

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const stack = (page: Page) => page.locator('#warned-stack')
const attributes = (page: Page) =>
	page.locator('.floating-toolbar').getByRole('button', { name: /^Attributes/ })
const panel = (page: Page) => page.locator('.toolbar-panel:popover-open')

/** The id of the block selected as a whole. */
const selectedId = (page: Page) =>
	page.evaluate(() => {
		const { selection } =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!.state
		return 'node' in selection ? (selection.node as { attrs: { id?: string } }).attrs.id : null
	})

test("a component's own classes reach the rules, also while it's selected", async ({ page }) => {
	await expect(stack(page)).toHaveClass(/\bsf-is-error\b/)
	await selectBlock(page, 'warned-stack')
	await expect(attributes(page)).toHaveAccessibleName('Attributes: 1 warning')
	await attributes(page).click()
	await expect(panel(page)).toContainText('One block has 2 arrangements: sl-stack and sl-inset')
	// Only the Stack's own: not its mark, which is the editor's.
	await expect(
		panel(page).getByText('Comes with this block: sl-stack', { exact: true }),
	).toBeVisible()

	// A change while it's selected runs the rules again, its own sl-stack still read from its box.
	const classRow = panel(page).getByLabel('class', { exact: true })
	await classRow.fill('sl-inset sf-gap-sm')
	await classRow.press('Enter')
	await expect(stack(page)).toHaveClass(/\bsf-gap-sm\b/)
	await expect(stack(page)).toHaveClass(/\bsf-on-targeted\b/)
	await expect(stack(page)).toHaveClass(/\bsf-is-error\b/)

	// Typed away in the class row, the warning goes.
	await classRow.fill('sf-gap-sm')
	await classRow.press('Enter')
	await expect(stack(page)).not.toHaveClass(/\bsf-is-error\b/)
	await expect(attributes(page)).toHaveAccessibleName('Attributes')
	await expect(panel(page)).not.toContainText('arrangements')
})

test('the breadcrumbs show a block with a warning around the cursor', async ({ page }) => {
	await page.locator('#warned-stack-text').click()
	await settle(page)
	const crumbs = page.locator('.node-path button')
	await expect(crumbs.filter({ hasText: 'layout-stack' })).toHaveClass(/\bsf-variant-danger\b/)
	await expect(crumbs.last()).not.toHaveClass(/\bsf-variant-/)
})

test("an inline piece's warning shows on its line, and on the piece when the toolbar's on it", async ({
	page,
}) => {
	const piece = page.locator('#warned-line span')
	await expect(piece).toHaveClass(/\bsf-is-error\b/)
	await selectBlock(page, 'warned-line')
	await expect(attributes(page)).toHaveAccessibleName('Attributes: 1 warning')
	await attributes(page).click()
	await expect(panel(page)).toContainText('cqw is sized by a container')
	await page.keyboard.press('Escape')

	await piece.click()
	await settle(page)
	const crumb = page.locator('.node-path button', { hasText: /^span$/ })
	await expect(crumb).toHaveClass(/\bsf-variant-danger\b/)
	await crumb.click()
	await settle(page)
	await expect(attributes(page)).toHaveAccessibleName('Attributes: 1 warning')
})

test('the count selects the next block with a warning, then the first', async ({ page }) => {
	const count = page.locator('.editor-top-bar').getByRole('button', { name: /go to the next/ })
	await selectBlock(page, 'warned-stack')
	await count.click()
	await settle(page)
	expect(await selectedId(page)).toBe('warned-line')
	await expect(attributes(page)).toHaveAccessibleName('Attributes: 1 warning')

	// None after it: the first on the page, before the Stack.
	await count.click()
	await settle(page)
	const first = await page.evaluate(
		() =>
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!.state
				.selection.from,
	)
	expect(first).toBeLessThan(await nodePosition(page, 'warned-stack'))
	await expect(page.locator('.tiptap.page-document .ProseMirror-selectednode')).toHaveClass(
		/\bsf-is-(error|warning)\b/,
	)
	await expect(attributes(page)).toHaveAccessibleName(/^Attributes: \d+ warnings?$/)
})

// What points to warnings takes their blocks' colour: a problem's wherever there's one among them,
// otherwise a suggestion's. The top bar's count, and its badge on "⋮" where the row is narrow, go
// by the page; the Attributes button by its block.
test("the count and the Attributes button take a problem's colour over a suggestion's", async ({
	page,
}) => {
	const setPage = (html: string) =>
		page.evaluate((html) => {
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.commands.setContent(html)
		}, html)
	const count = page.locator('.editor-top-bar').getByRole('button', { name: /go to the next/ })
	const onMenu = page.locator('.editor-top-bar .sf-badge.sf-is-overlay')
	const suggestion = '<p id="suggested" style="color: red">A suggestion</p>'

	// The number in the count is the count's colour, quiet as it is, once the count's fade ends.
	const numberInCountColour = async () => {
		await finishFades(page)
		const [own, number] = await count.evaluate((button) => [
			getComputedStyle(button).color,
			getComputedStyle(button.querySelector('.sf-counter')!).color,
		])
		expect(number).toBe(own)
	}

	await setPage(suggestion)
	await selectBlock(page, 'suggested')
	for (const pointer of [count, onMenu, attributes(page)])
		await expect(pointer).toHaveClass(/\bsf-variant-warning\b/)
	await numberInCountColour()

	await setPage(`${suggestion}<p id="problem" style="width: 10cqw">A problem</p>`)
	await selectBlock(page, 'suggested')
	await expect(count).toHaveClass(/\bsf-variant-danger\b/)
	await expect(onMenu).toHaveClass(/\bsf-variant-danger\b/)
	await numberInCountColour()
	await expect(attributes(page)).toHaveClass(/\bsf-variant-warning\b/)
	await selectBlock(page, 'problem')
	await expect(attributes(page)).toHaveClass(/\bsf-variant-danger\b/)

	// In the panel only a warning's icon says its type without colour, so the icon has a name.
	for (const [block, type] of [
		['suggested', 'Suggestion'],
		['problem', 'Problem'],
	] as const) {
		await selectBlock(page, block)
		await attributes(page).click()
		await expect(panel(page).getByRole('paragraph').getByRole('img')).toHaveAccessibleName(type)
		await page.keyboard.press('Escape')
	}

	// Narrow, the count is an item in "⋮".
	await page.setViewportSize({ width: 390, height: 844 })
	await page.getByRole('button', { name: 'Editor actions' }).click()
	await expect(page.getByRole('button', { name: /go to the next/ })).toHaveClass(
		/\bsf-variant-danger\b/,
	)
})

// Each part of a block's line says one thing (docs/design-system/themes/root-theme/parts.md, "Line
// parts"): a targeted block's line is thick and at half alpha, and keeps what else is true of it (a
// problem's colour and dashes, selected's text). Untargeted, a problem's line is full alpha.
// Lines draw in the colours' inks. The blocks inside keep their own lines.
test('a targeted line keeps what else is true of the block', async ({ page }) => {
	await page.evaluate(() => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.setContent(
				'<p id="small" class="sl-stack sl-inset sf-size-xs">Two arrangements</p>'
					+ '<p id="picked" class="sf-on-selected">Picked</p>'
					+ '<blockquote id="quote"><p id="inside" class="sl-stack sl-inset">Inside</p></blockquote>',
			)
	})
	const lineOf = async (id: string) => {
		const seen = await page.locator(`#${id}`).evaluate((el) => {
			const own = getComputedStyle(el)
			const token = (name: string) => own.getPropertyValue(name).trim()
			return {
				style: own.outlineStyle,
				thick: own.outlineWidth === token('--sf-stroke-3'),
				color: own.outlineColor,
				danger: token('--sf-danger_ink'),
				accent: token('--sf-accent_ink'),
			}
		})
		const color = inRgb(seen.color)
		const channels = (token: string) => token.split(/\s+/).join(', ')
		return {
			style: seen.style,
			thick: seen.thick,
			solidDanger: color === `rgb(${channels(seen.danger)})`,
			halfDanger: color.startsWith(`rgba(${channels(seen.danger)},`),
			halfAccent: color.startsWith(`rgba(${channels(seen.accent)},`),
		}
	}

	await selectBlock(page, 'quote')
	expect(await lineOf('quote')).toMatchObject({ style: 'solid', thick: true, halfAccent: true })
	// A problem inside keeps its own thin line, full alpha.
	expect(await lineOf('inside')).toMatchObject({
		style: 'dashed',
		thick: false,
		solidDanger: true,
	})

	await selectBlock(page, 'small')
	await expect(page.locator('#small')).toHaveClass(/\bsf-is-error\b/)
	expect(await lineOf('small')).toMatchObject({ style: 'dashed', thick: true, halfDanger: true })

	// Selected's text, as they were before it was targeted.
	const words = () => page.locator('#picked').evaluate((el) => getComputedStyle(el).color)
	const pickedWords = await words()
	await selectBlock(page, 'picked')
	expect(await lineOf('picked')).toMatchObject({ style: 'solid', thick: true, halfAccent: true })
	expect(await words()).toBe(pickedWords)
})
