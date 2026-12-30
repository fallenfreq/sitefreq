import type { Page } from '@playwright/test'
// The table's commands, in the editor's types (`setCellSelection`).
import type {} from '@tiptap/extension-table'
import type { Slice } from '@tiptap/pm/model'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { expect, test } from './fixtures'
import { appMessages, openTests, settle } from './helpers'

// A paste or drop from another page or app says what the page couldn't keep, after it goes in
// (pasteNotice.ts): the code view's check, read beside ProseMirror's own reading of the clipboard,
// and shown only when the two agree.

test.beforeEach(async ({ page, themeClass }) => {
	await openTests(page, themeClass)
})

// A short page to paste into, outside the undo history.
const lines =
	'<h2>Heading line</h2><p>First line</p><p>Second line</p><pre><code>let code</code></pre>'
	+ '<p>A <a href="https://example.test">link text</a> here</p>'
	+ '<table><tbody><tr><td><p>One</p></td><td><p>Two</p></td></tr>'
	+ '<tr><td><p>Three</p></td><td><p>Four</p></td></tr></tbody></table>'
const setPage = (page: Page, html = lines) =>
	page.evaluate((html) => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.chain()
			.setMeta('addToHistory', false)
			.setContent(html)
			.run()
	}, html)

/** The position just after this text (or `at` characters into it), where it's first on the page. */
const after = (page: Page, text: string, at = text.length) =>
	page.evaluate(
		([text, at]) => {
			const { doc } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
					.state
			let found = -1
			doc.descendants((node, pos) => {
				if (found >= 0) return false
				if (node.isText && node.text!.includes(text))
					found = pos + node.text!.indexOf(text) + at
				return true
			})
			if (found < 0) throw new Error(`No "${text}" on the page`)
			return found
		},
		[text, at] as const,
	)
const select = (page: Page, from: number, to = from) =>
	page.evaluate(
		([from, to]) => {
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.chain()
				.focus()
				.setTextSelection({ from, to })
				.run()
		},
		[from, to] as const,
	)

/**
 * Pastes as the browser does: a paste event holding the clipboard's HTML (none for null), its
 * plain text, and any other kinds of data a program put there.
 */
const paste = async (
	page: Page,
	html: string | null,
	text = (html ?? '').replace(/<[^>]*>/g, ''),
	more: Record<string, string> = {},
) => {
	await page.evaluate(
		([html, text, more]) => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			const data = new DataTransfer()
			if (html !== null) data.setData('text/html', html)
			data.setData('text/plain', text)
			for (const [kind, value] of Object.entries(more)) data.setData(kind, value)
			const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
			Object.defineProperty(event, 'clipboardData', { value: data })
			view.dom.dispatchEvent(event)
		},
		[html, text, more] as const,
	)
	await settle(page)
}

/** Drops this HTML at the position, as dragged in from another app. */
const dropFromElsewhere = async (page: Page, html: string, to: number) => {
	await page.evaluate(
		([html, to]) => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			const { left, top, bottom } = view.coordsAtPos(to)
			const dataTransfer = new DataTransfer()
			dataTransfer.setData('text/html', html)
			dataTransfer.setData('text/plain', html.replace(/<[^>]*>/g, ''))
			const event = {
				clientX: left + 1,
				clientY: (top + bottom) / 2,
				bubbles: true,
				cancelable: true,
				dataTransfer,
			}
			const { node } = view.domAtPos(to)
			const target = node instanceof Element ? node : node.parentElement!
			target.dispatchEvent(new DragEvent('dragover', event))
			target.dispatchEvent(new DragEvent('drop', event))
		},
		[html, to] as const,
	)
	await settle(page)
}

/** Drags the selected text to the position, within the page. */
const dragText = async (page: Page, from: number, to: number) => {
	await page.evaluate(
		([from, to]) => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			const point = (pos: number) => {
				const { left, top, bottom } = view.coordsAtPos(pos)
				return { clientX: left + 1, clientY: (top + bottom) / 2 }
			}
			const dataTransfer = new DataTransfer()
			const event = (pos: number) => ({
				...point(pos),
				bubbles: true,
				cancelable: true,
				dataTransfer,
			})
			const at = (pos: number) => {
				const { node } = view.domAtPos(pos)
				return node instanceof Element ? node : node.parentElement!
			}
			const source = at(from)
			source.dispatchEvent(new DragEvent('dragstart', event(from)))
			const target = at(to)
			target.dispatchEvent(new DragEvent('dragover', event(to)))
			target.dispatchEvent(new DragEvent('drop', event(to)))
			source.dispatchEvent(new DragEvent('dragend', event(to)))
		},
		[from, to] as const,
	)
	await settle(page)
}

/** The messages showing, then dismissed, so the next case's are its own. */
const messages = async (page: Page) => {
	await settle(page)
	const shown = (await page.locator('.toast-message').allTextContents()).map((text) =>
		text.trim(),
	)
	for (const dismiss of await page
		.locator('.toast')
		.getByRole('button', { name: 'Dismiss' })
		.all())
		await dismiss.click()
	await expect(page.locator('.toast')).toHaveCount(0)
	return shown
}
const notice = async (page: Page) => (await messages(page)).join(' | ') || null

// Each row of the plan's table, pasted in the middle of a line.
test('a paste from another app says what the page could not keep, and only that', async ({
	page,
}) => {
	const cases: [html: string, notice: string | null][] = [
		['<section><p>a</p><p>b</p></section>', 'This paste lost <section>.'],
		['<div><p>a</p><p>b</p></div>', 'This paste lost <div>.'],
		['<h5>Five</h5>', 'This paste lost <h5>.'],
		[
			'<p data-x="1" dir="rtl" title="t">attr</p>',
			'This paste lost data-x="1" on <p> (and 2 more).',
		],
		[
			'<img src="data:image/png;base64,iVBOR">',
			'This paste lost <img src="data:image/png;base64,iVBOR">.',
		],
		['<!--c--><p>after comment</p>', 'This paste lost comments: <!--c-->.'],
		// A box whose words were kept is named by its tag, not as if its words went.
		[
			'<p><font face="Arial">font words</font></p>',
			'This paste lost <font face="Arial"> inside <p>.',
		],
		// Written the page's way, meaning the same: nothing lost.
		[
			'<p><b>bold</b> <span style="color:#000000">c</span></p><table><tr><td align="center">x</td></tr></table>',
			null,
		],
		// Fitted to the place: a heading into a line holding text.
		['<h2>Head</h2>', null],
	]
	for (const [html, said] of cases) {
		await setPage(page)
		await select(page, await after(page, 'First'))
		await paste(page, html)
		expect.soft(await notice(page), html).toBe(said)
	}

	// Lines from another app into a heading become its text.
	await setPage(page)
	await select(page, await after(page, 'Heading'))
	await paste(page, '<p>one</p><p>two</p>')
	expect.soft(await notice(page), 'lines into a heading').toBe(null)
})

test('a paste into code, over selected cells or as plain text says nothing', async ({ page }) => {
	const lost = '<section><p>a</p><p>b</p></section>'
	await setPage(page)
	await select(page, await after(page, 'let'))
	await paste(page, lost)
	expect.soft(await notice(page), 'into code').toBe(null)

	// prosemirror-tables fits it into the cells.
	await setPage(page)
	const cells = await page.evaluate(() => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		const found: number[] = []
		editor.state.doc.descendants((node, pos) => {
			if (node.type.name === 'tableCell') found.push(pos)
		})
		editor
			.chain()
			.focus()
			.setCellSelection({ anchorCell: found[0]!, headCell: found[3]! })
			.run()
		return found.length
	})
	expect(cells).toBe(4)
	await paste(page, '<h2 data-x="1">Head</h2>')
	expect.soft(await notice(page), 'over selected cells').toBe(null)

	// Cmd+Shift+V: ProseMirror reads the plain text.
	await setPage(page)
	await select(page, await after(page, 'First'))
	await page.keyboard.down('Shift')
	await paste(page, lost)
	await page.keyboard.up('Shift')
	expect.soft(await notice(page), 'as plain text').toBe(null)

	// A clipboard with no HTML, inside a link: written as a linked line.
	await setPage(page)
	await select(page, await after(page, 'link'))
	await paste(page, null, 'more words')
	expect.soft(await notice(page), 'plain text inside a link').toBe(null)
})

test('Undo takes the whole paste back', async ({ page }) => {
	await setPage(page)
	const before = await page.evaluate(() =>
		JSON.stringify(
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.getJSON(),
		),
	)
	await select(page, await after(page, 'First'))
	await paste(page, '<section><p>a</p><p>b</p></section>')
	expect(await notice(page)).toBe('This paste lost <section>.')
	// Dismissing the notice took the focus.
	await page.evaluate(() =>
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.view.focus(),
	)
	await page.keyboard.press('ControlOrMeta+z')
	await settle(page)
	expect(
		await page.evaluate(() =>
			JSON.stringify(
				document
					.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
					.editor!.getJSON(),
			),
		),
	).toBe(before)
})

// What a clipboard adds for the program reading it isn't the author's: left out of the notice.
test('what the clipboard adds to a copy is left out of the notice', async ({ page }) => {
	// A copy from this page, as Windows puts it on the clipboard.
	await setPage(page)
	const copied = await page.evaluate(
		([from, to]) => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			view.focus()
			document
				.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
				.editor!.commands.setTextSelection({ from, to })
			const data = new DataTransfer()
			const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true })
			Object.defineProperty(event, 'clipboardData', { value: data })
			view.dom.dispatchEvent(event)
			return data.getData('text/html')
		},
		[await after(page, 'First', 2), await after(page, 'Second', 3)] as const,
	)
	expect(copied).toContain('data-pm-slice')
	await select(page, await after(page, 'Heading'))
	await paste(page, copied)
	expect.soft(await notice(page), 'a copy from this page').toBe(null)
	await setPage(page)
	await select(page, await after(page, 'Heading'))
	await paste(page, `<!--StartFragment-->${copied}<!--EndFragment-->`)
	expect.soft(await notice(page), "a copy from this page in Windows' comments").toBe(null)
	await setPage(page)
	await select(page, await after(page, 'Heading'))
	await paste(page, '<!--StartFragment--><!--mine--><p>x</p><!--EndFragment-->')
	expect
		.soft(await notice(page), 'a comment of its own')
		.toBe('This paste lost comments: <!--mine-->.')

	// A copy from a web page in Chrome ends with a line break, which ProseMirror skips; before
	// Windows' closing comment it's read.
	const web =
		'<p style="box-sizing: border-box; color: rgb(0, 0, 0); font-family: Arial; font-size: 16px" data-web="1">First line of text</p>'
	const pasted = async (html: string) => {
		await setPage(page)
		await select(page, await after(page, 'First'))
		await paste(page, html)
		return notice(page)
	}
	const bare = await pasted(web)
	expect(bare, 'the copy, with nothing lost of its own, would prove nothing').not.toBe(null)
	expect
		.soft(await pasted(`<meta charset="utf-8">${web}<br class="Apple-interchange-newline">`))
		.toBe(bare)
	expect
		.soft(
			await pasted(
				`<!--StartFragment-->${web}<br class="Apple-interchange-newline"><!--EndFragment-->`,
			),
		)
		.toBe(bare)

	// A whole document, as Word writes a copy: its header isn't named.
	expect
		.soft(
			await pasted(
				'<html><head><meta name="Generator" content="Microsoft Word"><title>t</title>'
					+ '<link rel="File-List" href="file.xml"><style>p.MsoNormal{margin:0}</style></head><body>'
					+ '<!--StartFragment--><p class="MsoNormal" lang="EN-GB">Word <b>bold</b></p><!--EndFragment--></body></html>',
			),
		)
		.toBe('This paste lost lang="EN-GB" on <p>.')
})

test('a drop from another app says what the page could not keep, as a paste does', async ({
	page,
}) => {
	await setPage(page)
	await dropFromElsewhere(page, '<section><p>a</p><p>b</p></section>', await after(page, 'First'))
	expect.soft(await notice(page), 'a box around blocks').toBe('This paste lost <section>.')
	// All of it lost: ProseMirror puts nothing in, and makes no change.
	await dropFromElsewhere(
		page,
		'<img src="data:image/png;base64,iVBOR">',
		await after(page, 'Second'),
	)
	expect
		.soft(await notice(page), 'a picture written into its address')
		.toBe('This paste lost <img src="data:image/png;base64,iVBOR">.')
	// Into the editor without the focus: ProseMirror's drop gives it the focus before putting the
	// table in, which is a change of its own.
	await setPage(page)
	await page.getByRole('button', { name: 'Code view' }).focus()
	await expect(page.getByRole('button', { name: 'Code view' })).toBeFocused()
	await dropFromElsewhere(
		page,
		'<table data-x="1"><tr><td><p>x</p></td></tr></table>',
		await after(page, 'Second'),
	)
	expect
		.soft(await notice(page), 'into the editor without the focus')
		.toBe('This paste lost data-x="1" on <table>.')
})

// Read, but something else went in, or nothing: no notice.
test('no notice where what was read is not what went in', async ({ page }) => {
	// A web address over selected text makes it a link.
	await setPage(page)
	await select(page, await after(page, 'Second', 0), await after(page, 'Second'))
	await paste(
		page,
		'<a href="https://example.test" data-x="1">https://example.test</a>',
		'https://example.test',
	)
	expect.soft(await notice(page), 'a web address over selected text').toBe(null)

	// A copy from VS Code goes in as a code block, from its plain text.
	await setPage(page)
	await select(page, await after(page, 'First'))
	await paste(
		page,
		'<div style="color: #d4d4d4;" data-x="1"><div><span style="color: #569cd6;">let</span> x</div></div>',
		'let x',
		{ 'vscode-editor-data': '{"mode":"javascript"}' },
	)
	expect.soft(await notice(page), "VS Code's copy").toBe(null)

	// A table pasted with the cursor in a cell: prosemirror-tables puts its cells in the table.
	await setPage(page)
	await select(page, await after(page, 'One'))
	await paste(page, '<table data-x="1"><tr><td data-y="1">z</td></tr></table>')
	expect.soft(await notice(page), 'a table into a cell').toBe(null)

	// A web address over text that's already that link: Link's handler changes nothing.
	await setPage(page)
	await select(page, await after(page, 'link text', 0), await after(page, 'link text'))
	await paste(
		page,
		'<a href="https://example.test" data-x="1">https://example.test</a>',
		'https://example.test',
	)
	expect.soft(await notice(page), 'a web address over that same link').toBe(null)
})

// Over inline code, which takes no other formatting, Link's handler can't make a link, and the
// paste goes in as read.
test('a web address where no link can go says what it lost', async ({ page }) => {
	await setPage(page, '<p>A <code>inline code</code> b</p>')
	await select(page, await after(page, 'inline code', 0), await after(page, 'inline code'))
	await paste(
		page,
		'<a href="https://example.test" data-x="1">https://example.test</a>',
		'https://example.test',
	)
	expect(await notice(page)).toBe('This paste lost data-x="1" on <a>.')
})

// What was read is never said with a later paste or drop. Read with no paste or drop around it,
// as none a person makes leaves it: the paste's reader, reached through the editor.
test('what was read is never said for a later paste or drop', async ({ page }) => {
	const readAlone = () =>
		page.evaluate(() => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			const box = document.createElement('div')
			box.innerHTML = '<section><p>a</p></section>'
			view.someProp('clipboardParser')!.parseSlice(box, {})
		})
	await setPage(page)
	await select(page, await after(page, 'let'))
	await readAlone()
	await paste(page, '<p>x</p>')
	expect.soft(await notice(page), 'a paste into code').toBe(null)
	await select(page, await after(page, 'First', 0), await after(page, 'First'))
	await readAlone()
	await dragText(page, await after(page, 'First', 2), await after(page, 'Heading'))
	expect.soft(await notice(page), 'text dragged').toBe(null)
})

// A clipboard with neither HTML nor text, such as a screenshot: ProseMirror lets the browser
// paste into a hidden box and reads that a moment later. Firefox writes the picture there with its
// image in its address, which the page refuses.
test('a paste read a moment later says what it lost', async ({ page }) => {
	await setPage(page)
	await select(page, await after(page, 'First'))
	await page.evaluate(async () => {
		const { view } =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
		Object.defineProperty(event, 'clipboardData', { value: new DataTransfer() })
		view.dom.dispatchEvent(event)
		// What the browser would paste into the box, which a script's event doesn't.
		const box = [...view.dom.parentElement!.children].find(
			(el) => el instanceof HTMLElement && el.style.left === '-10000px',
		)
		if (!box) throw new Error('No box for the paste')
		box.innerHTML = '<img src="data:image/png;base64,iVBOR">'
		await new Promise((done) => setTimeout(done, 100))
	})
	expect(await notice(page)).toBe('This paste lost <img src="data:image/png;base64,iVBOR">.')
})

// No person can make the two readings differ, or the check fail: a check hands the paste's reader
// another (pasteNotice.ts).
test("a reading the check doesn't agree with, or a check that fails, changes nothing", async ({
	page,
}) => {
	// A reading that differs is warned of; a check that fails is a bug, logged as an error.
	const said = appMessages(page, ['warning', 'error'])
	const swapCheck = (how: 'differs' | 'fails') =>
		page.evaluate((how) => {
			const { view } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
			const reader = view.someProp('clipboardParser') as unknown as {
				check: (...args: unknown[]) => { read: Slice }
			}
			const own = reader.check
			reader.check = (...args) => {
				if (how === 'fails') throw new Error('A failing check')
				const found = own(...args)
				const empty = (found.read.constructor as typeof Slice).empty
				return { ...found, read: empty }
			}
		}, how)
	for (const how of ['differs', 'fails'] as const) {
		await setPage(page)
		await swapCheck(how)
		await select(page, await after(page, 'First'))
		await paste(page, '<section><p>pasted a</p><p>pasted b</p></section>')
		expect.soft(await notice(page), how).toBe(null)
		await expect
			.soft(page.locator('.tiptap.page-document p', { hasText: 'pasted b' }), how)
			.toHaveCount(1)
		expect.soft(said.join('\n'), how).toMatch(/paste/i)
		said.length = 0
	}
})

// The trial's pastes ("The trial's pastes", in the plan): from outside, and copies from the test
// page, each into each kind of place on it. The check reads beside ProseMirror and speaks only
// when the two agree; a reading that differs is warned of in the console, named here.
const fromOutside = [
	'<section><p>a</p><p>b</p></section>',
	'<div>t1</div><div>t2</div><div>t3</div>',
	'<h5>Five</h5>',
	'<p data-x="1" dir="rtl" title="t">attr</p>',
	'<img src="data:image/png;base64,iVBOR">',
	'<!--c--><p>after comment</p>',
	'<p><b>bold</b> <span style="color:#000000">c</span></p><table><tr><td align="center">x</td></tr></table>',
	'<meta charset="utf-8"><p style="box-sizing: border-box; color: rgb(0, 0, 0); font-family: Arial; font-size: 16px">First line of text</p><br class="Apple-interchange-newline">',
	'<html><head><meta name="Generator" content="Microsoft Word"><title>t</title><style>p.MsoNormal{margin:0}</style></head><body><!--StartFragment--><p class="MsoNormal">Word <b>bold</b></p><!--EndFragment--></body></html>',
	'<font face="Arial">font words</font>',
	'<ul><li>one</li><li>two</li></ul>',
	'<blockquote><p>q1</p><p>q2</p></blockquote>',
	'<h2>Head</h2>',
	'<span>just text</span>',
	'<table><tr><th>h</th></tr><tr><td>c</td></tr></table>',
	'<b><i>bi</i></b> <a href="mailto:a@b.test">ln</a> <code>c</code> <b><code>bc</code></b>',
	'<span style="color:red"><span style="font-size:20px">x</span></span>',
	'<pre><code>let x</code></pre>',
	'<p>a<br>b<br></p><br>',
	'<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>done</p></li></ul>',
]
test('the check reads every paste as ProseMirror does', async ({ page }) => {
	test.setTimeout(600_000)
	const found = await page.evaluate(async (fromOutside) => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		const { view } = editor
		const start = editor.getJSON()
		const reset = () => editor.chain().setMeta('addToHistory', false).setContent(start).run()
		const { doc } = editor.state

		// Into: after the first character of the first line of each kind in each kind of block
		// holding it, whose text is longer than three.
		const places: [string, number][] = []
		const kinds = new Set<string>()
		doc.descendants((node, pos) => {
			if (!node.isTextblock || node.type.spec.code || node.textContent.length <= 3)
				return true
			const kind = `${node.type.name} in ${doc.resolve(pos).parent.type.name}`
			if (!kinds.has(kind)) places.push([kind, pos + 2])
			kinds.add(kind)
			return false
		})

		// From the page: stretches from random places, each block that isn't a line selected whole,
		// and in each of the first three tables all its cells and one cell.
		const copies: [string, () => void][] = []
		let seed = 7
		const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
		const size = doc.content.size
		for (let i = 0; i < 40; i++) {
			const most = i < 20 ? 60 : 1500
			const from = Math.floor(next() * size)
			const to = Math.min(size, from + 1 + Math.floor(next() * most))
			copies.push([`${from} to ${to}`, () => editor.commands.setTextSelection({ from, to })])
		}
		const blockKinds = new Set<string>()
		doc.descendants((node, pos) => {
			const { name } = node.type
			if (
				node.isBlock
				&& !node.isTextblock
				&& !['tableRow', 'tableCell', 'tableHeader'].includes(name)
				&& !blockKinds.has(name)
			) {
				blockKinds.add(name)
				copies.push([`a ${name} whole`, () => editor.commands.setNodeSelection(pos)])
			}
			return true
		})
		const tables: number[][] = []
		doc.descendants((node, pos) => {
			if (node.type.name !== 'table') return true
			const cells: number[] = []
			node.descendants((cell, at) => {
				const role = cell.type.spec['tableRole']
				if (role !== 'cell' && role !== 'header_cell') return true
				cells.push(pos + 1 + at)
				return false
			})
			tables.push(cells)
			return false
		})
		for (const [n, cells] of tables.slice(0, 3).entries()) {
			const select = (head: number) => () =>
				editor.commands.setCellSelection({ anchorCell: cells[0]!, headCell: head })
			copies.push([`table ${n + 1}, all its cells`, select(cells.at(-1)!)])
			copies.push([`table ${n + 1}, one cell`, select(cells[0]!)])
		}

		const differed: string[] = []
		const noticed: string[] = []
		let pasting = ''
		const { warn, error } = console
		// The paste's own warnings, and errors (a check that failed): selecting a stretch can warn too.
		console.warn = console.error = (...args: unknown[]) => {
			if (pasting) differed.push(`${pasting}: ${args.map(String).join(' ')}`)
		}
		const watcher = new MutationObserver(() => {
			for (const shown of document.querySelectorAll('.toast-message'))
				if (!shown.hasAttribute('data-seen')) {
					shown.setAttribute('data-seen', '')
					noticed.push(`${pasting}: ${shown.textContent!.trim()}`)
				}
		})
		watcher.observe(document.body, { childList: true, subtree: true })
		const pasteAt = async (pos: number, html: string, text: string) => {
			reset()
			editor.commands.setTextSelection(pos)
			const data = new DataTransfer()
			data.setData('text/html', html)
			data.setData('text/plain', text)
			const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
			Object.defineProperty(event, 'clipboardData', { value: data })
			view.dom.dispatchEvent(event)
			await new Promise((done) => setTimeout(done))
			pasting = ''
		}
		let pastes = 0
		try {
			for (const html of fromOutside)
				for (const [place, pos] of places) {
					pasting = `${html.slice(0, 50)} into ${place}`
					await pasteAt(pos, html, html.replace(/<[^>]*>/g, ''))
					pastes++
				}
			const outsideNoticed = noticed.length
			for (const [copy, selecting] of copies) {
				reset()
				selecting()
				const data = new DataTransfer()
				const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true })
				Object.defineProperty(event, 'clipboardData', { value: data })
				view.dom.dispatchEvent(event)
				const html = data.getData('text/html')
				const text = data.getData('text/plain')
				if (!html) differed.push(`${copy}: nothing copied`)
				for (const [place, pos] of places) {
					pasting = `${copy} into ${place}`
					await pasteAt(pos, html, text)
					pastes++
				}
			}
			return {
				places: places.length,
				pastes,
				outsideNoticed: outsideNoticed > 0,
				differed,
				fromPageNoticed: noticed.slice(outsideNoticed),
			}
		} finally {
			Object.assign(console, { warn, error })
			watcher.disconnect()
			reset()
		}
	}, fromOutside)
	expect(found.places, 'the kinds of place on the test page').toBeGreaterThanOrEqual(14)
	expect(found.outsideNoticed, 'a notice for what pastes from outside lost').toBe(true)
	expect(found.differed, `readings that differed, of ${found.pastes}`).toEqual([])
	expect(found.fromPageNoticed, 'notices for copies from this page').toEqual([])
})

test("the code view still refuses what it can't read", async ({ page }) => {
	await setPage(page)
	await page.getByRole('button', { name: 'Code view' }).click()
	await page.evaluate((code) => {
		const editor = [
			...document.querySelectorAll<TiptapEditorHTMLElement>('.tiptap.page-document'),
		].find((el) => el.checkVisibility())!.editor!
		editor.commands.setContent({
			type: 'doc',
			content: [{ type: 'codeBlock', content: [{ type: 'text', text: code }] }],
		})
	}, '<section><p>a</p></section>')
	await page.getByRole('button', { name: 'Code view' }).click()
	expect(await messages(page)).toEqual(["The page can't read <section> in this code."])
})
