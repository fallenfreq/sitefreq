import type { Page } from '@playwright/test'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { box, nodePosition, openTests, selectBlock, settle, toggleSelection } from './helpers'

// What's dragged over the page goes where the line shows (editor/blockDrop/): each case asks where
// the line is, then lets go and asks where the block went.

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

const words = 'word '.repeat(60)

const write = async (page: Page, html: string) => {
	await page.evaluate(
		(html) =>
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.commands.setContent(html),
		`<p id="top">Top</p><p id="above">Above</p>${html}<p id="end">End</p>`,
	)
	await settle(page)
}

/** The page's blocks by their ids, those in one in brackets after it: `cols[one two]`. */
const outline = (page: Page) =>
	page.evaluate(() => {
		const inside = (parent: ProseMirrorNode): string =>
			parent.content.content
				.map((node) => {
					const name = String(node.attrs['id'] ?? node.type.name)
					return node.isTextblock || node.isLeaf ? name : `${name}[${inside(node)}]`
				})
				.join(' ')
		return inside(
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!.state
				.doc,
		)
	})

const dropLine = (page: Page) => page.locator('.drop-line--page')

/** A point in a block: how far across and down it, and how many pixels past that. */
type In = [id: string, across: number, down: number, dx?: number, dy?: number]

const moveOver = async (page: Page, [id, across, down, dx = 0, dy = 0]: In) => {
	const block = page.locator(`#${id}`)
	const { height: tall } = await box(block)
	// On the screen and clear of the top bar, as a drag held near the window's edge scrolls it.
	await block.evaluate(
		(el, inside) =>
			scrollBy({
				top: el.getBoundingClientRect().top + inside - innerHeight / 2,
				behavior: 'instant',
			}),
		tall * down + dy,
	)
	const { left, top, width, height } = await box(block)
	const [x, y] = [left + width * across + dx, top + height * down + dy]
	await page.mouse.move(x, y, { steps: 6 })
	// Held there, a browser says where a drag is many times a second; Playwright only as it moves. The
	// first has the toolbar step aside if it's there, the next reaches the block under it.
	for (const nudge of [1, 0, 1]) {
		await settle(page)
		await page.mouse.move(x + nudge, y)
	}
	await settle(page)
}

const takeHandle = async (page: Page, id: string) => {
	await selectBlock(page, id)
	const { left, top, width, height } = await box(page.locator('.floating-drag-handle-wrapper'))
	await page.mouse.move(left + width / 2, top + height / 2)
	await page.mouse.down()
	await page.mouse.move(left + width, top + height / 2, { steps: 3 })
}

/** Starts a drag of the picture itself, not by its handle. */
const dragPicture = async (page: Page) => {
	const { left, top, width, height } = await box(page.locator('#picture'))
	await page.mouse.move(left + width * 0.8, top + height * 0.4)
	await page.mouse.down()
	await page.mouse.move(left + width * 0.8 + 10, top + height * 0.4 + 10, { steps: 4 })
}

/** Starts a drag of the first word of the block `from`, "Take". */
const dragTake = async (page: Page) => {
	await page.evaluate(() => {
		const { editor } = document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
		let at = 0
		editor!.state.doc.forEach((node, pos) => {
			if (node.attrs['id'] === 'from') at = pos + 1
		})
		editor!
			.chain()
			.focus()
			.setTextSelection({ from: at, to: at + 4 })
			.run()
	})
	await settle(page)
	const { left, top, height } = await box(page.locator('#from'))
	await page.mouse.move(left + 12, top + height / 2)
	await page.mouse.down()
	// On a Mac a press on words drags them once it has been held a moment.
	await page.waitForTimeout(300)
	await page.mouse.move(left + 30, top + height / 2 + 4, { steps: 4 })
}

/** Where the line is, beside which block: on its edge, or up to half a gap from it. */
type Line = ['left of' | 'right of' | 'above' | 'below' | 'in', string] | null

const expectLine = async (page: Page, line: Line, what: string) => {
	if (!line) return expect(dropLine(page), what).toHaveCount(0)
	const [where, id] = line
	const drawn = await box(dropLine(page))
	const block = await box(page.locator(`#${id}`))
	const isUpright = where === 'left of' || where === 'right of'
	expect(drawn.height > drawn.width, `${what}: upright`).toBe(isUpright)
	const at = isUpright ? drawn.left + drawn.width / 2 : drawn.top + drawn.height / 2
	const [from, to] = {
		'left of': [block.left - 20, block.left],
		'right of': [block.right, block.right + 20],
		above: [block.top - 20, block.top],
		below: [block.bottom, block.bottom + 20],
		in: [block.top, block.bottom],
	}[where]
	expect(at, `${what}: ${line.join(' ')}`).toBeGreaterThan(from! - 1)
	expect(at, `${what}: ${line.join(' ')}`).toBeLessThan(to! + 1)
}

interface Case {
	what: string
	html: string
	drag: string
	to: In
	line: Line
	goes: string
}

const moved = '<p id="moved">Moved</p>'
const card = (id: string, inside = `<p id="${id}-p">${id}</p>`) =>
	`<layout-card id="${id}">${inside}</layout-card>`
const cards = `<layout-columns id="cols">${card('one')}${card('two')}${card('three')}</layout-columns>`
const columns = `<div data-container class="sl-columns" id="cols"><p id="a">A</p><p id="b">${words}</p><p id="c">C</p></div>`
const list =
	'<ul id="list"><li id="i1"><p id="p1">One</p></li><li id="i2"><p id="p2">Two</p></li><li id="i3"><p id="p3">Three</p></li></ul>'

const byHandle: Case[] = [
	{
		what: 'the upper half of a long paragraph',
		html: `<p id="long">${words.repeat(5)}</p><p id="next">Next</p>${moved}`,
		drag: 'moved',
		to: ['long', 0.9, 0.35],
		line: ['above', 'long'],
		goes: 'top above moved long next end',
	},
	{
		what: 'up by one place, where its toolbar was',
		html: `<p id="next">Next</p>${moved}`,
		drag: 'moved',
		to: ['next', 0, 0.2, 20],
		line: ['above', 'next'],
		goes: 'top above moved next end',
	},
	{
		what: 'over itself',
		html: `${moved}<p id="next">Next</p>`,
		drag: 'moved',
		to: ['moved', 0.5, 0.7],
		line: null,
		goes: 'top above moved next end',
	},
	{
		what: 'the left of a middle column, low down',
		html: columns + moved,
		drag: 'moved',
		to: ['b', 0.1, 0.8],
		line: ['left of', 'b'],
		goes: 'top above cols[a moved b c] end',
	},
	{
		what: 'the right of a middle column, high up',
		html: columns + moved,
		drag: 'moved',
		to: ['b', 0.9, 0.1],
		line: ['right of', 'b'],
		goes: 'top above cols[a b moved c] end',
	},
	{
		what: 'the gap between columns',
		html: columns + moved,
		drag: 'moved',
		to: ['c', 0, 0.5, -6],
		line: ['left of', 'c'],
		goes: 'top above cols[a b moved c] end',
	},
	{
		what: 'the right of a middle column, read from right to left',
		html: columns.replace('id="cols"', 'id="cols" style="direction: rtl"') + moved,
		drag: 'moved',
		to: ['b', 0.9, 0.8],
		line: ['right of', 'b'],
		goes: 'top above cols[a moved b c] end',
	},
	{
		what: 'a cluster whose paragraphs each take a line',
		html: `<div data-container class="sl-cluster" id="cluster"><p id="a">${words}</p><p id="b">${words}</p></div>${moved}`,
		drag: 'moved',
		to: ['b', 0.9, 0.3],
		line: ['above', 'b'],
		goes: 'top above cluster[a moved b] end',
	},
	{
		what: 'a Card to the front of a row of Cards, by the first one’s side',
		html: cards,
		drag: 'three',
		to: ['one', 0, 0.5, 3],
		line: ['left of', 'one'],
		goes: 'top above cols[three[three-p] one[one-p] two[two-p]] end',
	},
	{
		what: 'a Card to the end of a row of Cards, by the last one’s side',
		html: cards,
		drag: 'one',
		to: ['three', 1, 0.5, -4],
		line: ['right of', 'three'],
		goes: 'top above cols[two[two-p] three[three-p] one[one-p]] end',
	},
	{
		what: 'a Card into another',
		html: cards,
		drag: 'three',
		to: ['one-p', 0.8, 0.8],
		line: ['below', 'one-p'],
		goes: 'top above cols[one[one-p three[three-p]] two[two-p]] end',
	},
	{
		what: 'beside the picture that’s all a Card in a row holds',
		html: `<layout-columns id="cols">${card('one', '<img id="small" src="/placeholders/bauhaus-400x300.svg" width="40" height="30">')}${card('two')}</layout-columns>${moved}`,
		drag: 'moved',
		to: ['one', 0.8, 0.8],
		line: ['below', 'small'],
		goes: 'top above cols[one[small moved] two[two-p]] end',
	},
	{
		what: 'an empty Card',
		html: card('empty', '') + moved,
		drag: 'moved',
		to: ['empty', 0.5, 0.5],
		line: ['in', 'empty'],
		goes: 'top above empty[moved] end',
	},
	{
		what: 'a list’s bullet',
		html: list + moved,
		drag: 'moved',
		to: ['p2', 0, 0.8, -8],
		line: ['below', 'p2'],
		goes: 'top above list[i1[p1] i2[p2 moved] i3[p3]] end',
	},
	{
		what: 'an item on another’s bullet',
		html: list,
		drag: 'i3',
		to: ['p1', 0, 0.2, -8],
		line: ['above', 'i1'],
		goes: 'top above list[i3[p3] i1[p1] i2[p2]] end',
	},
	{
		what: 'an item just above a Card',
		html: list + card('one'),
		drag: 'i1',
		to: ['one', 0.5, 0, 0, -3],
		line: ['above', 'one'],
		goes: 'top above list[i2[p2] i3[p3]] bulletList[i1[p1]] one[one-p] end',
	},
	{
		what: 'an item at the side of a table’s cell',
		html: `${list}<table id="table"><tbody><tr id="row"><td id="cell"><p id="in-cell">Cell</p></td><td id="other"><p id="in-other">Other</p></td></tr></tbody></table>`,
		drag: 'i1',
		to: ['cell', 0, 0.3, 3],
		line: ['above', 'in-cell'],
		goes: 'top above list[i2[p2] i3[p3]] table[row[cell[bulletList[i1[p1]] in-cell] other[in-other]]] end',
	},
]

for (const { what, html, drag, to, line, goes } of byHandle)
	test(`a block dragged by its handle goes where the line shows: ${what}`, async ({ page }) => {
		await write(page, html)
		await takeHandle(page, drag)
		await moveOver(page, to)
		await expectLine(page, line, what)
		await expect(page.locator('.floating-toolbar'), 'out of the way').toBeHidden()
		await page.mouse.up()
		await settle(page)
		expect(await outline(page)).toBe(goes)
		await expect(dropLine(page)).toHaveCount(0)
	})

// Columns set to collapse on a narrow screen are a stack there, so they're dropped on as one.
test('columns that have become a stack take a block above or below', async ({ page }) => {
	await page.setViewportSize({ width: 420, height: 900 })
	await write(page, columns.replace('sl-columns', 'sl-columns sl-collapse-md') + moved)
	await takeHandle(page, 'moved')
	await moveOver(page, ['b', 0.9, 0.2])
	await expectLine(page, ['above', 'b'], 'in a stack')
	await page.mouse.up()
	await settle(page)
	expect(await outline(page)).toBe('top above cols[a moved b c] end')
})

// Only the blocks selected together move, all of them, with another block selected whole.
test('blocks selected together go where the line shows, in page order', async ({ page }) => {
	await write(page, `${columns}<p id="m1">M1</p><p id="m2">M2</p>`)
	for (const id of ['m2', 'm1']) await toggleSelection(page, await nodePosition(page, id))
	await takeHandle(page, 'm1')
	await moveOver(page, ['b', 0.1, 0.8])
	await expectLine(page, ['left of', 'b'], 'two blocks')
	await page.mouse.up()
	await settle(page)
	expect(await outline(page)).toBe('top above cols[a m1 m2 b c] end')
})

// A browser drags a picture itself, whether it was selected first or not.
for (const isSelected of [false, true])
	test(`a picture dragged by itself goes where the line shows, ${isSelected ? 'selected first' : 'not selected'}`, async ({
		page,
	}) => {
		await write(
			page,
			`${columns}<img id="picture" src="/placeholders/bauhaus-400x300.svg" width="200" height="150">`,
		)
		if (isSelected) await selectBlock(page, 'picture')
		await dragPicture(page)
		await moveOver(page, ['b', 0.1, 0.8])
		await expectLine(page, ['left of', 'b'], 'a picture')
		await page.mouse.up()
		await settle(page)
		expect(await outline(page)).toBe('top above cols[a picture b c] end')
	})

// A file has no drag of its own in the page: only what's said as it passes over.
test('the line shows where a picture’s file would go, and the toolbar steps aside for it', async ({
	page,
}) => {
	await write(page, columns)
	await selectBlock(page, 'end')
	const toolbar = page.locator('.floating-toolbar')
	await expect(toolbar).toBeVisible()
	const { left, top, width, height } = await box(page.locator('#b'))
	const fire = (type: string) =>
		page.evaluate(
			({ type, x, y }) => {
				const dataTransfer = new DataTransfer()
				dataTransfer.items.add(new File(['x'], 'one.png', { type: 'image/png' }))
				document.querySelector('#b')!.dispatchEvent(
					new DragEvent(type, {
						bubbles: true,
						cancelable: true,
						dataTransfer,
						clientX: x,
						clientY: y,
					}),
				)
			},
			{ type, x: left + width * 0.9, y: top + height * 0.3 },
		)
	await fire('dragenter')
	await fire('dragover')
	await expectLine(page, ['right of', 'b'], 'a file')
	await expect(toolbar).toBeHidden()
	// Off the window again.
	await fire('dragleave')
	await expect(dropLine(page)).toHaveCount(0)
	await expect(toolbar).toBeVisible()
})

test('dragged text shows its line in the text', async ({ page }) => {
	await write(page, '<p id="from">Take these words</p><p id="into">Into this line</p>')
	await dragTake(page)
	await moveOver(page, ['into', 0, 0.5, 40])
	const line = await box(dropLine(page))
	const into = await box(page.locator('#into'))
	expect(line.height, 'upright').toBeGreaterThan(line.width)
	expect(line.top, 'in the line of text').toBeGreaterThan(into.top - 3)
	expect(line.bottom, 'in the line of text').toBeLessThan(into.bottom + 3)
	await page.mouse.up()
	await settle(page)
	await expect(page.locator('#into')).toHaveText(/^I.*Take.*line$/)
	await expect(page.locator('#from')).toHaveText(' these words')
})

test('words dropped on an empty Card go in it, where the line shows', async ({ page }) => {
	await write(page, `<p id="from">Take these words</p>${card('empty', '')}`)
	await dragTake(page)
	await moveOver(page, ['empty', 0.5, 0.5])
	await expectLine(page, ['in', 'empty'], 'words')
	await page.mouse.up()
	await settle(page)
	await expect(page.locator('#empty')).toHaveText('Take')
	expect(await outline(page)).toBe('top above from empty[paragraph] end')
})

// The picture's own element leaves the page as it's dropped, so the browser never says that drag
// ended, and TipTap took the next block for another editor's and deleted it.
test('a block dragged by its handle stays, after a picture was dragged by itself', async ({
	page,
}) => {
	await write(
		page,
		`<p id="a">A</p><img id="picture" src="/placeholders/bauhaus-400x300.svg" width="200" height="150"><p id="b">B</p>`,
	)
	await dragPicture(page)
	await moveOver(page, ['a', 0.5, 0.2])
	await page.mouse.up()
	await settle(page)
	expect(await outline(page)).toBe('top above picture a b end')
	await takeHandle(page, 'b')
	await moveOver(page, ['a', 0.5, 0.2])
	await page.mouse.up()
	await settle(page)
	// TipTap's deleting came a moment after the drop.
	await page.waitForTimeout(100)
	expect(await outline(page)).toBe('top above picture b a end')
})

// Safari before 26.5 doesn't say where a drag goes as it leaves something; Playwright's does.
test('the toolbar stays aside in a browser that doesn’t say where a drag goes', async ({
	page,
}) => {
	await write(page, `<p id="next">Next</p>${moved}`)
	await page.evaluate(() =>
		Object.defineProperty(MouseEvent.prototype, 'relatedTarget', { get: () => null }),
	)
	await takeHandle(page, 'moved')
	await moveOver(page, ['next', 0, 0.2, 20])
	await expectLine(page, ['above', 'next'], 'held where the toolbar was')
	await expect(page.locator('.floating-toolbar')).toBeHidden()
	await page.mouse.up()
	await settle(page)
	expect(await outline(page)).toBe('top above moved next end')
})

// A drag begun outside an open panel closes it, as a click does: it covered the block above.
test('an open toolbar panel closes for a drag of the page', async ({ page }) => {
	await write(page, `<p id="next">Next</p>${moved}`)
	await selectBlock(page, 'moved')
	await page.locator('.floating-toolbar').getByRole('button', { name: 'Change Type' }).click()
	const panel = page.locator('.editor-tools .popover-box:popover-open')
	await expect(panel).toHaveCount(1)
	const { left, top, width, height } = await box(page.locator('.floating-drag-handle-wrapper'))
	await page.mouse.move(left + width / 2, top + height / 2)
	await page.mouse.down()
	await page.mouse.move(left + width, top + height / 2, { steps: 3 })
	await expect(panel).toHaveCount(0)
	await moveOver(page, ['next', 0, 0.2, 20])
	await expectLine(page, ['above', 'next'], 'where the toolbar was')
	await page.mouse.up()
	await settle(page)
	expect(await outline(page)).toBe('top above moved next end')
})

test('a file dragged onto the open Picture panel stays over it', async ({ page }) => {
	await write(page, '<p id="a">Words</p>')
	await page.evaluate(
		(at) =>
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.commands.focus(at + 1),
		await nodePosition(page, 'a'),
	)
	await settle(page)
	await page
		.locator('.floating-toolbar')
		.getByRole('button', { name: /picture/i })
		.click()
	const panel = page.locator('.picture-panel')
	await expect(panel).toBeVisible()
	// The window the file comes from has the focus.
	await page.evaluate(() => {
		if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
	})
	const { left, top } = await box(panel)
	// Over the page, then the panel: each event goes to what's drawn there, as a browser sends it.
	for (const x of [left - 60, left + 10, left + 10])
		await page.evaluate(
			({ x, y }) => {
				const dataTransfer = new DataTransfer()
				dataTransfer.items.add(new File(['x'], 'one.png', { type: 'image/png' }))
				for (const type of ['dragenter', 'dragover'])
					document.elementFromPoint(x, y)!.dispatchEvent(
						new DragEvent(type, {
							bubbles: true,
							cancelable: true,
							dataTransfer,
							clientX: x,
							clientY: y,
						}),
					)
				return new Promise(requestAnimationFrame)
			},
			{ x, y: top + 10 },
		)
	await expect(panel).toBeVisible()
	await expect(panel, 'ready to take it').toHaveClass(/sf-on-targeted/)
})
