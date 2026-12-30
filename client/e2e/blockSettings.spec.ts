import type { Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { box, openTests, selectBlock, settle } from './helpers'

// A tool changes a block's settings in place: a block selected whole stays selected, and keeps
// its other settings (docs/editor.md).

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const toolbar = (page: Page) => page.locator('.floating-toolbar')
const panel = (page: Page) => page.locator('.toolbar-panel:popover-open')
const named = (name: string) => new RegExp(`(^|\\s)${name}(\\s|$)`)
const selected = named('ProseMirror-selectednode')

const setPage = (page: Page, html: string) =>
	page.evaluate((html) => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.setContent(html)
	}, html)

for (const [tool, pick, gives] of [
	['Colour', 'primary', 'sf-bg-primary-1'],
	['Font', 'mono', 'sf-font-mono'],
	['Aspect ratio', '16:9', 'sl-aspect-16-9'],
	['Corners', '2', 'sf-radius-2'],
	['Shadow', 'md', 'sf-shadow-md'],
] as const) {
	test(`a pick in ${tool} keeps a Card clicked by its frame selected`, async ({ page }) => {
		await setPage(
			page,
			'<p>Above</p><layout-card id="card" class="sf-size-md"><p id="in-card">In a Card</p></layout-card>',
		)
		const card = page.locator('#card')
		const frame = await box(card)
		const text = await box(page.locator('#in-card'))
		await page.mouse.click(text.left + 20, (frame.top + text.top) / 2)
		await settle(page)
		await expect(card).toHaveClass(selected)

		await toolbar(page).getByRole('button', { name: tool, exact: true }).click()
		// Font's family chips each show "Aa" in their family, named by their title.
		await (
			tool === 'Font'
				? panel(page).getByTitle(pick, { exact: true })
				: panel(page).getByRole('button', { name: pick, exact: true })
		).click()
		await expect(card).toHaveClass(named(gives))
		await expect(card).toHaveClass(selected)
		// No cursor went into its text: the text's tools stay away.
		await expect(toolbar(page).getByRole('button', { name: 'Bold', exact: true })).toHaveCount(
			0,
		)
	})
}

// The tools offer a theme's steps in the design system's order, smallest to largest, not by name.
test('the tools offer the steps in their order', async ({ page }) => {
	await setPage(page, '<p id="block">A block</p>')
	await selectBlock(page, 'block')
	await toolbar(page).getByRole('button', { name: 'Shadow', exact: true }).click()
	await expect(panel(page).getByRole('button')).toHaveText(['none', 'sm', 'md', 'lg', 'xl'])
	await page.keyboard.press('Escape')
	await toolbar(page).getByRole('button', { name: 'Font', exact: true }).click()
	const sizes = panel(page).locator('.fp-section').filter({ hasText: 'font size' })
	await expect(sizes.getByRole('button')).toHaveText([
		'×',
		'xs',
		'sm',
		'base',
		'lg',
		'xl',
		...['2xl', '3xl', '4xl', '5xl', '6xl', '7xl', '8xl', '9xl'],
	])
})

// Adding a row writes nothing: the block keeps the theme's spacing until a size is picked.
test('a padding row added writes nothing until a size is picked', async ({ page }) => {
	await setPage(page, '<layout-card id="card"><p>In a Card</p></layout-card>')
	const card = page.locator('#card')
	const themePadding = await card.evaluate((el) => getComputedStyle(el).paddingTop)
	await selectBlock(page, 'card')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	await panel(page).getByRole('button', { name: 'Add padding', exact: true }).click()
	const padding = panel(page).getByLabel('padding', { exact: true })
	await expect(padding).toBeVisible()
	await expect(card).not.toHaveClass(/sf-padding-/)
	await expect(card).toHaveCSS('padding-top', themePadding)
	await padding.selectOption({ label: 'md' })
	await expect(card).toHaveClass(named('sf-padding-md'))
})

// A block inside a line changes in place too.
test('a pick in Font sizes an icon selected whole, which stays selected', async ({ page }) => {
	await setPage(
		page,
		'<p>Go <span id="icon" class="material-symbols-rounded sf-icon">home</span> now</p>',
	)
	await selectBlock(page, 'icon')
	const icon = page.locator('#icon')
	await expect(icon).toHaveClass(selected)
	await toolbar(page).getByRole('button', { name: 'Font', exact: true }).click()
	await panel(page).getByRole('button', { name: '2xl', exact: true }).click()
	await expect(icon).toHaveClass(named('sf-text-2xl'))
	await expect(icon).toHaveClass(named('sf-icon'))
	await expect(icon).toHaveClass(selected)
})

// An icon's text is its name in the icon font: read out, it's "aspect_ratio" in the middle of a
// sentence (docs/design-system/essentials/page-format.md, "Icons").
test("an icon isn't read out, or by the name it's given, which a link with nothing else is told it needs", async ({
	page,
}) => {
	const icon = (id: string) =>
		`<span id="${id}" class="material-symbols-rounded sf-icon">arrow_back</span>`
	await setPage(
		page,
		`<p id="beside">Go ${icon('unnamed')} back</p>`
			+ `<p id="line"><a href="/">${icon('icon')}</a></p>`,
	)
	expect(await page.locator('#beside').ariaSnapshot()).toBe('- paragraph: Go back')
	const attributes = toolbar(page).getByRole('button', { name: /^Attributes/ })
	await selectBlock(page, 'icon')
	await expect(page.locator('#icon')).toHaveClass(named('sf-is-error'))
	await expect(attributes).toHaveAccessibleName('Attributes: 1 warning')
	await attributes.click()
	await expect(panel(page)).toContainText('A screen reader has nothing to read in this link')
	await panel(page).getByRole('button', { name: 'aria-label' }).click()
	const name = panel(page).getByLabel('aria-label', { exact: true })
	await name.fill('Back home')
	await name.press('Enter')
	await expect(page.getByRole('link', { name: 'Back home' })).toBeVisible()
	await expect(page.locator('#line').getByRole('img', { name: 'Back home' })).toBeVisible()
	await expect(page.locator('#icon')).not.toHaveClass(named('sf-is-error'))
	// Kept as the author gave it: how it's hidden or announced is drawn, not saved.
	const kept = await page.evaluate(() =>
		document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!.getHTML(),
	)
	expect(kept).toContain('aria-label="Back home"')
	expect(kept).not.toMatch(/aria-hidden|role=/)
	// A name of spaces only is none: its text isn't read in place of it.
	await name.fill(' ')
	await name.press('Enter')
	await expect(page.locator('#icon')).toHaveClass(named('sf-is-error'))
	await expect(page.locator('#icon')).toHaveAttribute('aria-hidden', 'true')
})

// An icon is one thing with nothing inside it, so what's put on a line goes round it with the words
// beside it, and the cursor never goes in.
test('a link and bold go round an icon with the words beside it, and typing stays out of it', async ({
	page,
}) => {
	await setPage(
		page,
		'<p id="line">Read more <span id="icon" class="material-symbols-rounded sf-icon">arrow_forward</span></p>',
	)
	await page.evaluate(() => {
		const { editor } = document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
		const end = editor!.state.doc.content.size - 1
		editor!.chain().focus().setTextSelection({ from: 1, to: end }).run()
	})
	const linkTo = async (address: string) => {
		await toolbar(page).getByRole('button', { name: 'Link', exact: true }).click()
		await page.getByPlaceholder('https://example.com').fill(address)
		await page.keyboard.press('Enter')
	}
	await linkTo('https://example.test')
	const link = page.locator('#line a')
	await expect(link).toHaveCount(1)
	await expect(link.locator('#icon')).toHaveCount(1)
	await expect(page.locator('#icon a')).toHaveCount(0)
	await expect(page.getByRole('link', { name: 'Read more', exact: true })).toBeVisible()

	// The icon alone in a link: bold on it doesn't pass for words.
	await setPage(
		page,
		'<p id="line"><span id="icon" class="material-symbols-rounded sf-icon">home</span></p>',
	)
	await selectBlock(page, 'icon')
	await linkTo('https://example.test')
	await expect(page.locator('#line a #icon')).toHaveClass(named('sf-is-error'))
	await selectBlock(page, 'icon')
	await page.keyboard.press('ControlOrMeta+b')
	await expect(page.locator('#line strong #icon')).toHaveClass(named('sf-is-error'))

	await setPage(
		page,
		'<p id="line">Go <span id="icon" class="material-symbols-rounded sf-icon">home</span> now</p>',
	)
	const icon = await box(page.locator('#icon'))
	await page.mouse.click(icon.right + 1, (icon.top + icon.bottom) / 2)
	await page.keyboard.type('x')
	// Past the x, on to the icon, which it selects whole as it does a picture, and past it.
	for (const isOnIcon of [false, true, false]) {
		await page.keyboard.press('ArrowLeft')
		await settle(page)
		await expect(page.locator('#icon.ProseMirror-selectednode')).toHaveCount(isOnIcon ? 1 : 0)
	}
	await page.keyboard.type('y')
	await expect(page.locator('#icon')).toHaveText('home')
	await expect(page.locator('#line')).toHaveText('Go yhomex now')
})

// ProseMirror's own picture beside it, for the cursor, isn't one of the row's items.
test("an icon that starts a line laid out as a row sits at the line's edge", async ({ page }) => {
	await setPage(
		page,
		'<p id="line" class="sl-cluster sf-gap-lg"><span id="icon" class="material-symbols-rounded">home</span> Save</p>',
	)
	await expect(page.locator('#line > img')).toHaveCount(1)
	const [line, icon] = [await box(page.locator('#line')), await box(page.locator('#icon'))]
	expect(icon.left).toBeCloseTo(line.left, 0)
})

// The line break ProseMirror ends the row with is hidden where a page is read, and is needed here.
test('a click past an icon that ends a row writes after it', async ({ page }) => {
	await setPage(
		page,
		'<p>Above</p><p id="line" class="sl-cluster sf-gap-lg">Home <span id="icon" class="material-symbols-rounded">home</span></p>',
	)
	const icon = await box(page.locator('#icon'))
	await page.mouse.click(icon.right + 60, (icon.top + icon.bottom) / 2)
	await page.keyboard.type('x')
	await expect(page.locator('#line')).toHaveText('Home homex')
})

// The toolbar works on what the breadcrumbs say, however deep they were last used.
test('with the cursor beside an icon, the toolbar works on its line', async ({ page }) => {
	await setPage(
		page,
		'<p>Above</p><p id="line">Read more <span id="icon" class="material-symbols-rounded">home</span></p>',
	)
	await selectBlock(page, 'icon')
	await expect(toolbar(page).getByRole('button', { name: 'heading 1' })).toHaveCount(0)
	await page.evaluate(() => {
		const { editor } = document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
		editor!.commands.setTextSelection(editor!.state.doc.content.size - 1)
	})
	await expect(toolbar(page).getByRole('button', { name: 'heading 1' })).toBeVisible()
})

// Font goes by the theme's sizes, not by what a class starts with: sf-text-block isn't one.
test("Font shows and replaces a block's size, keeping its other sf-text- classes and its font", async ({
	page,
}) => {
	await setPage(
		page,
		'<p id="block" class="sf-text-block sf-text-lg" style="font-family: Georgia">A block</p>',
	)
	await selectBlock(page, 'block')
	await toolbar(page).getByRole('button', { name: 'Font', exact: true }).click()
	await expect(panel(page).getByRole('button', { name: 'lg', exact: true })).toHaveClass(
		named('sf-on-selected'),
	)
	await panel(page).getByRole('button', { name: '2xl', exact: true }).click()
	const block = page.locator('#block')
	await expect(block).toHaveClass(named('sf-text-2xl'))
	await expect(block).toHaveClass(named('sf-text-block'))
	await expect(block).not.toHaveClass(named('sf-text-lg'))
	// A size keeps the block's own font.
	await expect(block).toHaveAttribute('style', 'font-family: Georgia;')
})

for (const [kind, html] of [
	['a paragraph', '<p id="block">A block</p>'],
	['a Card', '<layout-card id="block"><p>In a Card</p></layout-card>'],
	[
		'a to-do item',
		'<ul data-type="taskList"><li data-type="taskItem" id="block"><p>An item</p></li></ul>',
	],
] as const) {
	test(`after Undo and Redo ${kind} selected whole is selected again`, async ({ page }) => {
		// Opened as the editor opens a page, outside the undo history: changes within half a second
		// are one Undo step, so Undo could take the page back too.
		await page.evaluate((html) => {
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.chain()
				.setMeta('addToHistory', false)
				.setContent(`<p>Above</p>${html}`)
				.run()
		}, html)
		await selectBlock(page, 'block')
		await toolbar(page).getByRole('button', { name: 'Corners', exact: true }).click()
		await panel(page).getByRole('button', { name: '2', exact: true }).click()
		const block = page.locator('#block')
		await toolbar(page).getByRole('button', { name: 'Undo', exact: true }).click()
		await expect(block).not.toHaveClass(named('sf-radius-2'))
		await expect(block, 'after Undo').toHaveClass(selected)
		await toolbar(page).getByRole('button', { name: 'Redo', exact: true }).click()
		await expect(block).toHaveClass(named('sf-radius-2'))
		await expect(block, 'after Redo').toHaveClass(selected)
	})
}

test('a language picked keeps a code block selected and colours its code, Undo and Redo too', async ({
	page,
}) => {
	await setPage(page, '<p>Above</p><pre id="code"><code>const edge = true</code></pre>')
	await selectBlock(page, 'code')
	const code = page.locator('#code')
	const coloured = code.locator('[class^="hljs-"]')
	await toolbar(page).getByRole('button', { name: 'Language', exact: true }).click()
	await panel(page).getByRole('button', { name: 'JavaScript', exact: true }).click()
	await expect(coloured).not.toHaveCount(0)
	await expect(code).toHaveClass(selected)
	for (const round of [1, 2]) {
		await page.keyboard.press('ControlOrMeta+z')
		await expect(coloured, `Undo ${round}`).toHaveCount(0)
		await page.keyboard.press('ControlOrMeta+Shift+z')
		await expect(coloured, `Redo ${round}`).not.toHaveCount(0)
	}
	await expect(code).toHaveClass(selected)
})

test("a video's new address keeps its class, style and id, and plays from the start", async ({
	page,
}) => {
	await setPage(
		page,
		'<p>Above</p><iframe data-youtube-video id="video" class="sl-center" style="max-width: 400px" src="https://www.youtube.com/embed/3lTUAWOgoHs?start=30"></iframe>',
	)
	const video = page.locator('#video')
	await expect(video).toHaveAttribute('src', /start=30/)
	await selectBlock(page, 'video')
	await toolbar(page).getByRole('button', { name: 'youtube address', exact: true }).click()
	const address = toolbar(page).getByRole('textbox', { name: 'youtube address' })
	await address.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
	await address.press('Enter')
	await expect(video).toHaveAttribute('src', /\/embed\/dQw4w9WgXcQ/)
	await expect(video).not.toHaveAttribute('src', /start=/)
	await expect(video).toHaveClass(named('sl-center'))
	await expect(video).toHaveClass(selected)
	await expect(video).toHaveAttribute('style', 'max-width: 400px;')
})

test("a picture's new address keeps its class, style and id", async ({ page }) => {
	await setPage(
		page,
		'<p>Above</p><img id="picture" class="sl-aspect-16-9" style="width: 50%" src="/placeholders/bauhaus-400x300.svg" />',
	)
	await selectBlock(page, 'picture')
	await toolbar(page).getByRole('button', { name: 'Replace picture' }).click()
	const address = page.getByRole('textbox', { name: "Or a picture's web address" })
	await address.fill('/placeholders/bands-800x300.svg')
	await address.press('Enter')
	const picture = page.locator('#picture')
	await expect(picture).toHaveAttribute('src', '/placeholders/bands-800x300.svg')
	await expect(picture).toHaveClass(named('sl-aspect-16-9'))
	await expect(picture).toHaveClass(selected)
	await expect(picture).toHaveAttribute('style', 'width: 50%;')
})

// The block settings panel has a width of its own, so it queries itself: at its 300px, narrower
// than xs, the names go above the fields, whatever the page's width.
test('the block settings panel stacks its rows by its own width', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 844 })
	await settle(page)
	await page.getByText('A card', { exact: true }).click()
	await page
		.getByRole('button', { name: /^Attributes/ })
		.first()
		.click()
	const name = await box(panel(page).locator('label').getByText('id', { exact: true }))
	const field = await box(panel(page).getByLabel('id', { exact: true }))
	expect(name.bottom, 'the name above its field').toBeLessThanOrEqual(field.top)
})

test('the page, its code and a style are text fields a screen reader can name', async ({
	page,
}) => {
	await setPage(page, '<p id="styled" style="color: red">Styled</p>')
	const field = (name: string) => page.getByRole('textbox', { name, exact: true })
	const manyLines = ['aria-multiline', 'true'] as const
	await expect(field('Page content')).toHaveText('Styled')
	await expect(field('Page content')).toHaveAttribute(...manyLines)
	await selectBlock(page, 'styled')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	await expect(field('Style')).toHaveText('color: red')
	await expect(field('Style')).toHaveAttribute(...manyLines)
	await page.keyboard.press('Escape')
	await page.getByRole('button', { name: 'Code view' }).click()
	await expect(field('Code view')).toContainText('Styled')
	await expect(field('Code view')).toHaveAttribute(...manyLines)
	await expect(field('Page content'), 'hidden under its code').toHaveCount(0)
})

test('the Style box styles the block, and marks what the browser would drop', async ({ page }) => {
	await setPage(page, '<p id="styled" style="color: red">Styled</p>')
	await selectBlock(page, 'styled')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	const style = page.getByRole('textbox', { name: 'Style', exact: true })
	const marked = style.locator('[title]')
	const write = async (written: string) => {
		await style.click()
		await page.keyboard.press('ControlOrMeta+a')
		await page.keyboard.type(written)
	}
	const styled = page.locator('#styled')
	await write('color: blue; background: url("a;b.png")')
	await expect(styled).toHaveCSS('color', 'rgb(0, 0, 255)')
	await expect(marked, 'a ; in quotes is part of the value').toHaveCount(0)
	await write('colour: blue; width: wide; --mine: 1')
	// A word that starts a line is drawn in two, its first letter having the line's number.
	await expect(marked).toHaveText(['c', 'olour', 'wide'])
	for (const part of [0, 1])
		await expect(marked.nth(part)).toHaveAttribute(
			'title',
			"There's no CSS property called colour.",
		)
	await write('color: green')
	await expect(marked).toHaveCount(0)
	await expect(styled).toHaveCSS('color', 'rgb(0, 128, 0)')
})

test("the Style box is its block's: another block picked starts afresh, and what was typed stays with its own", async ({
	page,
}) => {
	await setPage(
		page,
		`<p id="a" style="color: red">First</p>${'<p>Between</p>'.repeat(12)}<p id="b" style="color: blue">Second</p>`,
	)
	await selectBlock(page, 'a')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	const style = page.getByRole('textbox', { name: 'Style', exact: true })
	await style.click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('color: green')
	// At once, before typing is taken to have stopped.
	const [a, b] = [page.locator('#a'), page.locator('#b')]
	await b.click()
	await expect(a).toHaveAttribute('style', /green/)
	await expect(b).toHaveAttribute('style', /blue/)

	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	await expect(style).toContainText('blue')
	await style.click()
	await page.keyboard.press('ControlOrMeta+z')
	await expect(style, "Undo doesn't bring the other block's back").toContainText('blue')
})

test('a style removed as it is typed stays removed', async ({ page }) => {
	await setPage(page, '<p id="styled" style="color: red">Styled</p>')
	await selectBlock(page, 'styled')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	const style = page.getByRole('textbox', { name: 'Style', exact: true })
	await style.click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('color: green')
	await panel(page).getByRole('button', { name: 'Remove style' }).click()
	await expect(style).toHaveCount(0)
	// Longer than typing takes to be taken as stopped.
	await page.waitForTimeout(800)
	await expect(page.locator('#styled')).not.toHaveAttribute('style')
})

test("Escape in the Style box closes its panel, and what's wrong is said under it", async ({
	page,
}) => {
	await setPage(page, '<p id="styled" style="color: red">Styled</p>')
	await selectBlock(page, 'styled')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	const style = page.getByRole('textbox', { name: 'Style', exact: true })
	await style.click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('colour: red;')
	await expect(style).toHaveAccessibleDescription(/no CSS property called/)
	await page.keyboard.press('Escape')
	await expect(style).toBeHidden()
})

// The style editor's full screen covers the screen even in a panel that scrolls, whose fade (a
// mask) would cut a fixed box to the panel: it's a modal dialog, drawn in the top layer over
// everything. Esc leaves full screen and the panel stays open.
test('the style editor goes full screen over everything', async ({ page }) => {
	await setPage(page, '<p id="styled" style="color: red">Styled</p>')
	await selectBlock(page, 'styled')
	await toolbar(page)
		.getByRole('button', { name: /^Attributes/ })
		.click()
	await panel(page).getByRole('button', { name: 'Full screen' }).click()
	await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible()
	const fullScreen = page.locator('dialog:modal')
	await expect(fullScreen, 'a modal dialog, in the top layer').toHaveCount(1)
	const [covers, screen] = await Promise.all([
		box(fullScreen),
		page.evaluate(() => [innerWidth, innerHeight]),
	])
	expect([covers.left, covers.top, covers.width, covers.height]).toEqual([0, 0, ...screen])
	await page.keyboard.press('Escape')
	await expect(page.getByRole('button', { name: 'Exit full screen' })).toHaveCount(0)
	await expect(panel(page), 'the panel stayed open').toBeVisible()
})
