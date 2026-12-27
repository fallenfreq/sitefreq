import type { Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { fakeReplies, openSeeded, settle, steadyRequests, storedPage, useTheme } from './helpers'

// A published page is drawn without the editor, from the same extensions.

/** A page's blocks as drawn, each as HTML, and where every element in them sits in the page. */
interface Drawn {
	blocks: string[]
	boxes: { tag: string; x: number; y: number; width: number; height: number }[]
}

// What only the editor draws, so it's left out of the editor's drawing before the two are compared:
// - `contenteditable`, `draggable`, `tabindex` (a component's box takes focus), the selection's,
//   the toolbar's (`sf-on-targeted`) and the placeholder's classes and text, and a warning's mark
//   (`sf-is-error`): for editing;
// - ProseMirror's empty pictures and its widgets (the gap cursor): for the cursor;
// - ProseMirror's line break after an inline that isn't one (an icon, a tag): for the cursor.
//   One that keeps an empty line or a last line's height is drawn on a published page too, as a
//   plain line break.
const drawnIn = (page: Page, box: string): Promise<Drawn> =>
	page.locator(box).evaluate((document) => {
		const forCursor = (element: Element) => {
			if (element.matches('img.ProseMirror-separator, .ProseMirror-widget')) return true
			if (!element.matches('br.ProseMirror-trailingBreak')) return false
			const before = element.previousSibling
			if (!before) return false
			if (before instanceof Element && before.localName === 'br') return false
			return !before.textContent?.endsWith('\n')
		}
		const kept = (element: Element): Element[] =>
			[...element.children].filter((child) => !forCursor(child))
		// From the corner of the document's content: the editor's has room above for its toolbar.
		const boxes: Drawn['boxes'] = []
		const { x: left, y: top } = document.getBoundingClientRect()
		const style = getComputedStyle(document)
		const corner = {
			x: left + document.clientLeft + parseFloat(style.paddingLeft),
			y: top + document.clientTop + parseFloat(style.paddingTop),
		}
		const measure = (element: Element) => {
			for (const child of kept(element)) {
				const { x, y, width, height } = child.getBoundingClientRect()
				// One not drawn (hidden), or drawn as its children only (`display: contents`), is nowhere.
				const drawn = child.getClientRects().length > 0
				boxes.push(
					drawn
						? { tag: child.localName, x: x - corner.x, y: y - corner.y, width, height }
						: { tag: child.localName, x: 0, y: 0, width: 0, height: 0 },
				)
				measure(child)
			}
		}
		measure(document)

		const clean = (element: Element) => {
			for (const child of [...element.children]) if (forCursor(child)) child.remove()
			for (const name of ['contenteditable', 'draggable', 'tabindex', 'data-placeholder'])
				element.removeAttribute(name)
			element.classList.remove(
				'ProseMirror-selectednode',
				'ProseMirror-trailingBreak',
				'is-empty',
				'is-editor-empty',
				'sf-is-error',
				'sf-on-targeted',
			)
			// A tick box's tick, as it's shown: the editor sets it, the published page writes it.
			if (element instanceof HTMLInputElement)
				element.toggleAttribute('checked', element.checked)
			// A switch (`allowfullscreen`) is on whatever its value: Vue writes it empty, as HTML does.
			if (element.hasAttribute('allowfullscreen')) element.setAttribute('allowfullscreen', '')
			if (element.getAttribute('class') === '') element.removeAttribute('class')
			if (element instanceof HTMLElement && element.hasAttribute('style'))
				element.setAttribute('style', element.style.cssText)
			// In one order, as the two may set them in another.
			const attributes = [...element.attributes].map(({ name, value }) => ({ name, value }))
			for (const { name } of attributes) element.removeAttribute(name)
			attributes.sort((a, b) => a.name.localeCompare(b.name))
			for (const { name, value } of attributes) element.setAttribute(name, value)
			for (const child of element.children) clean(child)
		}
		const copy = document.cloneNode(true)
		if (!(copy instanceof Element)) throw new Error('The page is not an element')
		clean(copy)
		return { blocks: [...copy.children].map((block) => block.outerHTML), boxes }
	})

/** The editor's page as saved, published, and opened at its own address. */
async function publish(page: Page, themeClass: string | null) {
	const content = await page.evaluate(
		() =>
			document.querySelector<TiptapEditorHTMLElement>('.tiptap')!.editor!.getJSON().content
			?? [],
	)
	await fakeReplies(page, { 'Pages.getBySlug': storedPage('published', 'Published', content) })
	await page.goto('/preview/published')
	await page.locator('.page-document > *').first().waitFor()
	await useTheme(page, themeClass)
	await page.evaluate(async () => {
		await document.fonts.ready
		await Promise.all(
			[...document.images].map((img) =>
				img.complete ? null : new Promise((done) => (img.onload = img.onerror = done)),
			),
		)
	})
	await settle(page)
}

for (const [seed, name, last] of [
	['tests', 'the test page', '#align-cluster-x-end-last'],
	['true', 'the demo page', '.page-document > :last-child'],
] as const)
	test(`${name}, published, is drawn and laid out as in the editor`, async ({
		page,
		themeClass,
	}) => {
		await openSeeded(page, seed, last, themeClass)
		const inEditor = await drawnIn(page, '.page-content:visible > .page-document')
		await publish(page, themeClass)
		const published = await drawnIn(page, '.page-content > .page-document')

		expect(published.blocks.length, 'as many blocks').toBe(inEditor.blocks.length)
		inEditor.blocks.forEach((block, at) =>
			expect.soft(published.blocks[at], `block ${at + 1}`).toBe(block),
		)
		expect(published.boxes.length, 'as many elements').toBe(inEditor.boxes.length)
		inEditor.boxes.forEach((box, at) => {
			const drawn = published.boxes[at]
			for (const side of ['x', 'y', 'width', 'height'] as const)
				expect
					.soft(
						Math.abs((drawn?.[side] ?? Infinity) - box[side]),
						`${box.tag} ${at + 1}'s ${side}`,
					)
					.toBeLessThanOrEqual(0.5)
		})
	})

const text = (text: string) => ({ type: 'text', text })
const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
const translated = [
	paragraph(text('Words to read '), { type: 'icon', attrs: { icon: 'home' } }, text(' and '), {
		type: 'text',
		text: 'inline_code',
		marks: [{ type: 'code' }],
	}),
	{ type: 'codeBlock', attrs: { language: 'css' }, content: [text('a { color: red }')] },
	paragraph(text('A second paragraph')),
]

// The words a translation would change: the text not marked to be left (`translate`, inherited).
const translatable = (page: Page) =>
	page.evaluate(() => {
		const words: string[] = []
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
		while (walker.nextNode()) {
			const { parentElement, textContent } = walker.currentNode
			if (parentElement?.translate && textContent?.trim()) words.push(textContent.trim())
		}
		return words.join(' ')
	})

test("a browser's translation changes a published page's words, not its icons or code", async ({
	page,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, { 'Pages.getBySlug': storedPage('words', 'Words', translated) })
	await page.goto('/preview/words')
	await expect(page.getByText('A second paragraph')).toBeVisible()
	const words = await translatable(page)
	expect(words).toContain('Words to read')
	expect(words).toContain('A second paragraph')
	for (const left of ['home', 'inline_code', 'color']) expect(words).not.toContain(left)

	// The page being edited is left whole: a translation there would be saved.
	await openSeeded(page, 'tests', '#align-cluster-x-end-last', null)
	expect(await translatable(page)).not.toContain('Layout test cases')
})

// Chrome's translation puts each run of text in `<font>`. ProseMirror, drawing the page, took that as
// a change to undo, and moved a selection across two paragraphs to the whole of the first.
test("a selection on a published page stays as made after a browser's translation", async ({
	page,
}) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('words', 'Words', [
			paragraph(text('Words to read')),
			paragraph(text('A second paragraph')),
		]),
	})
	await page.goto('/preview/words')
	await expect(page.getByText('A second paragraph')).toBeVisible()
	const made = await page.evaluate(() => {
		const translated = [...document.querySelectorAll('main p')].map((line) => {
			const outer = document.createElement('font')
			const inner = document.createElement('font')
			inner.textContent = (line.textContent ?? '').toUpperCase()
			outer.append(inner)
			line.replaceChildren(outer)
			return inner.firstChild
		})
		const [first, second] = translated
		if (!first || !second) throw new Error('The page has no two paragraphs')
		getSelection()!.setBaseAndExtent(first, 2, second, 3)
		return getSelection()!.toString()
	})
	expect(made).toMatch(/^RDS TO READ\s+A S$/)
	await page.waitForTimeout(300)
	expect(await page.evaluate(() => getSelection()!.toString())).toBe(made)
})

test("a click on a published to-do item's tick box doesn't tick it", async ({ page }) => {
	await steadyRequests(page)
	await fakeReplies(page, {
		'Pages.getBySlug': storedPage('to-do', 'To do', [
			{
				type: 'taskList',
				content: [
					{
						type: 'taskItem',
						attrs: { checked: false },
						content: [paragraph(text('Not yet'))],
					},
				],
			},
		]),
	})
	await page.goto('/preview/to-do')
	const tick = page.getByRole('checkbox', { name: 'Task item checkbox for Not yet' })
	await tick.click()
	await expect(tick).not.toBeChecked()
})
