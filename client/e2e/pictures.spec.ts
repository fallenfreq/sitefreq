import type { Page, Route } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/core'
import { expect, test } from './fixtures'
import { fakeReplies, moveTo, settle, storedPage } from './helpers'

// Adding a picture from your own device (T-302), as an admin does. No check can sign in, so the
// admin's session and the server's answers are faked; api/test/pictures.test.mjs has the server's.

const ID = '3f2b8c1e-0000-4000-8000-000000000001'
const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })

interface Sent {
	name: string | null
	description: string | null
	width: string | null
	height: string | null
	type: string
}

// What a form sent, read from its parts.
function formIn(route: Route): Sent {
	const text = route.request().postDataBuffer()!.toString('latin1')
	const field = (name: string) =>
		new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)\\r\\n`).exec(text)?.[1] ?? null
	const file = /name="file"[^\r]*\r\nContent-Type: ([^\r]+)\r\n/.exec(text)!
	return {
		name: field('name'),
		description: field('description'),
		width: field('width'),
		height: field('height'),
		type: file[1]!,
	}
}

// The last picture's own bytes, read in the page: WebKit doesn't show a check a form's file.
const lastFile = async (page: Page) =>
	Buffer.from(
		await page.evaluate(async () => {
			const bytes = new Uint8Array(await window.lastPicture!.arrayBuffer())
			return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
		}),
		'base64',
	)
declare global {
	interface Window {
		lastPicture?: File
	}
}

// An answer that comes only when told.
const held = () => {
	let resolve: (() => void) | undefined
	const ready = new Promise<void>((done) => (resolve = done))
	return { ready, arrive: () => resolve?.() }
}

// Answers each picture sent, once `ready` says.
async function takePictures(
	page: Page,
	{
		ready = Promise.resolve(),
		refuse = 0,
		hold,
	}: {
		ready?: Promise<void>
		refuse?: number
		/** Holds the ones of a width until told. */
		hold?: { width: string; until: Promise<void> }
	} = {},
) {
	const sent: Sent[] = []
	await page.addInitScript(() => {
		const send = XMLHttpRequest.prototype.send
		XMLHttpRequest.prototype.send = function (body) {
			const file = body instanceof FormData ? body.get('file') : null
			if (file instanceof File) window.lastPicture = file
			send.call(this, body)
		}
	})
	let left = refuse
	await page.route('**/trpc/adminPictures.add*', async (route) => {
		const form = formIn(route)
		await ready
		if (form.width === hold?.width) await hold.until
		if (left-- > 0) return route.abort('connectionreset')
		sent.push(form)
		await route.fulfill({
			json: {
				result: {
					data: {
						json: {
							pictureId: ID,
							width: Number(form.width),
							height: Number(form.height),
						},
					},
				},
			},
		})
	})
	await page.route('**/uploads/*', (route) =>
		route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>',
		}),
	)
	return sent
}

async function openPage(page: Page, replies: Parameters<typeof fakeReplies>[1] = {}) {
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPages.getBySlug': {
			...storedPage('bakery', 'Bakery', [paragraph('First line'), paragraph('Second line')]),
			pageId: 7,
			version: 1,
		},
		'adminPictures.describe': { pictureId: ID },
		...replies,
	})
	await page.goto('/editor/bakery')
	await page.locator('.tiptap.page-document p').first().waitFor()
}

// A picture made in the browser, as a file of the type asked.
const pictureFile = async (page: Page, type = 'image/jpeg', width = 3000, height = 1500) => {
	const base64 = await page.evaluate(
		([type, width, height]) => {
			const canvas = document.createElement('canvas')
			canvas.width = width
			canvas.height = height
			const context = canvas.getContext('2d')!
			for (let x = 0; x < width; x += 50) {
				context.fillStyle = `hsl(${x % 360} 80% 50%)`
				context.fillRect(x, 0, 50, height)
			}
			return canvas.toDataURL(type).split(',')[1]!
		},
		[type, width, height] as const,
	)
	return Buffer.from(base64, 'base64')
}

const doc = (page: Page) =>
	page.evaluate(() =>
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.getJSON()
			.content!.map(({ type, attrs, content }) =>
				type === 'image'
					? {
							src: attrs!['src'],
							alt: attrs!['alt'],
							width: attrs!['width'],
							height: attrs!['height'],
						}
					: ((content?.[0] as { text?: string } | undefined)?.text ?? ''),
			),
	)
const box = (page: Page) => page.getByRole('group', { name: 'Add a picture' })
const onItsWay = (page: Page) => page.getByRole('group', { name: 'Picture on its way' })
const picturesIn = (page: Page) => page.locator('.tiptap.page-document img[draggable]')
const openBox = async (page: Page) => {
	await page.locator('.tiptap.page-document p').first().click()
	await page.keyboard.press('End')
	await page.keyboard.press('Enter')
	await page.keyboard.type('/image')
	await page.keyboard.press('Enter')
	// It takes the keys a frame after it opens, from a field filled in before then.
	await expect(box(page).getByLabel('Describe it')).toBeFocused()
}
const choose = async (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) => {
	const picker = page.waitForEvent('filechooser')
	await box(page).getByRole('button', { name: 'Choose a picture' }).click()
	await (await picker).setFiles(file)
}
const placed = (over: object = {}) => ({
	src: `/uploads/${ID}`,
	alt: null,
	width: 2000,
	height: 1000,
	...over,
})

test('a picture chosen is made smaller, sent, and put in with its size and description', async ({
	page,
}) => {
	const sent = await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page)
	await openBox(page)
	await box(page).getByLabel('Describe it').fill('Two loaves')
	await choose(page, { name: 'loaves.jpg', mimeType: 'image/jpeg', buffer })
	await expect(picturesIn(page)).toHaveCount(1)
	await expect(onItsWay(page)).toBeHidden()
	// In place of the empty line it was asked from.
	expect(await doc(page)).toEqual(['First line', placed({ alt: 'Two loaves' }), 'Second line'])
	expect(sent).toHaveLength(1)
	expect(sent[0]).toMatchObject({
		name: 'loaves.jpg',
		description: 'Two loaves',
		width: '2000',
		height: '1000',
		type: 'image/webp',
	})
	const file = await lastFile(page)
	expect(file.subarray(8, 12).toString()).toBe('WEBP')
	expect(file.length).toBeLessThan(buffer.length)
	// One Undo takes it back.
	await page.keyboard.press('ControlOrMeta+z')
	expect(await doc(page)).toEqual(['First line', '', 'Second line'])
})

test('a small photo is still written afresh, so where it was taken is never sent', async ({
	page,
}) => {
	const sent = await takePictures(page)
	await openPage(page)
	const jpeg = await pictureFile(page, 'image/jpeg', 200, 100)
	// The camera's part of the file (APP1), as a phone writes where a photo was taken.
	const said = Buffer.from('Exif\0\0GPSLatitude 53.7632')
	const length = Buffer.alloc(2)
	length.writeUInt16BE(said.length + 2)
	const buffer = Buffer.concat([
		jpeg.subarray(0, 2),
		Buffer.from([0xff, 0xe1]),
		length,
		said,
		jpeg.subarray(2),
	])
	await openBox(page)
	await choose(page, { name: 'home.jpg', mimeType: 'image/jpeg', buffer })
	await expect(picturesIn(page)).toHaveCount(1)
	expect(sent[0]).toMatchObject({ width: '200', height: '100', type: 'image/webp' })
	expect(buffer.includes('GPSLatitude')).toBe(true)
	expect((await lastFile(page)).includes('GPSLatitude')).toBe(false)
})

test('one marked as decoration has an empty description', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page, 'image/png', 100, 50)
	await openBox(page)
	await box(page).getByLabel("It's only decoration").check()
	await choose(page, { name: 'swirl.png', mimeType: 'image/png', buffer })
	await expect(picturesIn(page)).toHaveCount(1)
	expect((await doc(page))[1]).toEqual(placed({ alt: '', width: 100, height: 50 }))
})

test('a file that is no picture is refused in words, and can be taken away', async ({ page }) => {
	const sent = await takePictures(page)
	await openPage(page)
	await openBox(page)
	await choose(page, {
		name: 'prices.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF-1.7'),
	})
	await expect(onItsWay(page).getByRole('alert')).toHaveText(
		"prices.pdf isn't a picture this browser can open",
	)
	await expect(onItsWay(page).getByRole('button', { name: 'Try again' })).toBeHidden()
	expect(sent).toEqual([])
	await onItsWay(page).getByRole('button', { name: 'Remove' }).click()
	await expect(onItsWay(page)).toBeHidden()
	expect(await doc(page)).toEqual(['First line', '', 'Second line'])
})

test('a dropped connection says so, and trying again sends the same picture', async ({ page }) => {
	const sent = await takePictures(page, { refuse: 1 })
	await openPage(page)
	const buffer = await pictureFile(page)
	await openBox(page)
	await choose(page, { name: 'loaves.jpg', mimeType: 'image/jpeg', buffer })
	await expect(onItsWay(page).getByRole('alert')).toContainText("Couldn't get an answer")
	await onItsWay(page).getByRole('button', { name: 'Try again' }).click()
	await expect(picturesIn(page)).toHaveCount(1)
	expect(sent).toHaveLength(1)
	expect(sent[0]!.name).toBe('loaves.jpg')
})

test('Save waits for a picture on its way, and what is typed meanwhile stays', async ({ page }) => {
	const { ready, arrive } = held()
	await takePictures(page, { ready })
	const saves: string[] = []
	await openPage(page, {
		'adminPages.save': (_, input) => {
			saves.push((input as { contentJson: string }).contentJson)
			return { version: 2 }
		},
	})
	const buffer = await pictureFile(page)
	await openBox(page)
	await choose(page, { name: 'loaves.jpg', mimeType: 'image/jpeg', buffer })
	await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
	await page.locator('.tiptap.page-document p').last().click()
	await page.keyboard.press('End')
	await page.keyboard.type(' typed')
	await page.getByRole('button', { name: 'Save', exact: true }).click()
	await expect(page.getByRole('button', { name: 'Waiting for the picture…' })).toBeVisible()
	expect(saves).toEqual([])
	// The code can't show it yet.
	await page.getByRole('button', { name: 'Code view' }).click()
	await expect(page.getByText('Wait for the picture to finish uploading first.')).toBeVisible()
	arrive()
	await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible()
	expect(saves).toHaveLength(1)
	expect(saves[0]).toContain(`/uploads/${ID}`)
	expect(saves[0]).toContain('Second line typed')
})

test("the toolbar's button asks the same, beside the toolbar and covering none of it", async ({
	page,
}) => {
	await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page)
	await page.locator('.tiptap.page-document p').first().click()
	await page.getByRole('button', { name: 'Add a picture' }).click()
	await expect(box(page)).toBeVisible()
	const panel = (await box(page).boundingBox())!
	const toolbar = (await page.locator('.floating-toolbar').boundingBox())!
	expect(panel.y >= toolbar.y + toolbar.height || panel.y + panel.height <= toolbar.y).toBe(true)
	await choose(page, { name: 'loaves.jpg', mimeType: 'image/jpeg', buffer })
	await expect(box(page)).toBeHidden()
	await expect(picturesIn(page)).toHaveCount(1)
	expect(await doc(page)).toEqual(['First line', placed(), 'Second line'])
})

test('Escape closes the panel, and the keys go back to the page', async ({ page }) => {
	await openPage(page)
	await openBox(page)
	await expect(box(page).getByLabel('Describe it')).toBeFocused()
	await page.keyboard.press('Escape')
	await expect(box(page)).toBeHidden()
	await page.keyboard.type('typed')
	expect(await doc(page)).toEqual(['First line', 'typed', 'Second line'])
})

for (const [first, width] of [
	['the first', '80'],
	['the second', '2000'],
] as const)
	test(`several dropped at once stay in their order, ${first} arriving first`, async ({
		page,
	}) => {
		const { ready, arrive } = held()
		await takePictures(page, { hold: { width, until: ready } })
		await openPage(page)
		const large = await pictureFile(page)
		const small = await pictureFile(page, 'image/jpeg', 80, 40)
		await dropFiles(page, [large, small])
		await expect(picturesIn(page)).toHaveCount(1)
		arrive()
		await expect(picturesIn(page)).toHaveCount(2)
		expect(await doc(page)).toEqual([
			'First line',
			placed(),
			placed({ width: 80, height: 40 }),
			'Second line',
		])
	})

for (const [how, line, key] of [
	['Backspace at the start of the line below', 'below', 'Backspace'],
	['Delete at the end of the line above', 'above', 'Delete'],
] as const)
	test(`${how} joins the two, and the picture goes after them`, async ({ page }) => {
		const { ready, arrive } = held()
		await takePictures(page, { ready })
		await openPage(page)
		await dropFiles(page, [await pictureFile(page)])
		await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
		await page.evaluate((line) => {
			const { editor } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			const endOfFirst = editor!.state.doc.firstChild!.nodeSize - 1
			editor!.commands.focus(line === 'above' ? endOfFirst : endOfFirst + 2)
		}, line)
		await page.locator('.tiptap.page-document:focus').waitFor()
		await page.keyboard.press(key)
		expect(await doc(page)).toEqual(['First lineSecond line'])
		arrive()
		await expect(picturesIn(page)).toHaveCount(1)
		// The editor keeps a line after a picture that ends the page.
		expect(await doc(page)).toEqual(['First lineSecond line', placed(), ''])
	})

test('a table column deleted takes the picture on its way in it, and leaves one table', async ({
	page,
}) => {
	const { ready, arrive } = held()
	const cell = (text: string) => ({ type: 'tableCell', content: [paragraph(text)] })
	const row = (...cells: string[]) => ({ type: 'tableRow', content: cells.map(cell) })
	await takePictures(page, { ready })
	await openPage(page, {
		'adminPages.getBySlug': {
			...storedPage('bakery', 'Bakery', [
				{ type: 'table', content: [row('a', 'b'), row('c', 'd')] },
				paragraph('Below'),
			]),
			pageId: 7,
			version: 1,
		},
	})
	const buffer = await pictureFile(page)
	await page.locator('.tiptap.page-document td p').nth(1).click()
	await pasteFile(page, buffer)
	await expect(
		page.locator('.tiptap.page-document td').nth(1).getByText('Uploading…'),
	).toBeVisible()
	await page.getByRole('button', { name: 'Column 2 menu' }).click()
	await page.getByRole('button', { name: 'Delete column' }).click()
	await expect(onItsWay(page)).toBeHidden()
	await expect(page.getByText('The picture stopped uploading')).toBeVisible()
	arrive()
	await expect(page.locator('.tiptap.page-document table')).toHaveCount(1)
	await expect(page.locator('.tiptap.page-document td')).toHaveText(['a', 'c'])
	await expect(picturesIn(page)).toHaveCount(0)
})

// Its cell is as empty as the one beside it until it lands.
test('a picture on its way to an empty cell goes with its column as another is moved past it', async ({
	page,
}) => {
	const { ready, arrive } = held()
	const cell = (text?: string) => ({
		type: 'tableCell',
		content: [text === undefined ? { type: 'paragraph' } : paragraph(text)],
	})
	const row = (...cells: (string | undefined)[]) => ({
		type: 'tableRow',
		content: cells.map(cell),
	})
	await takePictures(page, { ready })
	await openPage(page, {
		'adminPages.getBySlug': {
			...storedPage('bakery', 'Bakery', [
				{ type: 'table', content: [row('a', 'b'), row(undefined, undefined)] },
				paragraph('Below'),
			]),
			pageId: 7,
			version: 1,
		},
	})
	const cells = page.locator('.tiptap.page-document td')
	await cells.nth(3).click()
	await pasteFile(page, await pictureFile(page))
	await expect(cells.nth(3).getByText('Uploading…')).toBeVisible()
	await cells.first().click()
	await page.getByRole('button', { name: 'Column 1 menu' }).click()
	await page.getByRole('button', { name: 'Move right' }).click()
	await expect(cells.nth(0)).toHaveText('b')
	await expect(cells.nth(2).getByText('Uploading…')).toBeVisible()
	arrive()
	await expect(cells.nth(2).locator('img')).toHaveCount(1)
	await expect(picturesIn(page)).toHaveCount(1)
})

test('selecting all and typing stops a picture on its way, and says so', async ({ page }) => {
	await takePictures(page, { ready: held().ready })
	await openPage(page)
	await dropFiles(page, [await pictureFile(page)])
	await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
	await page.locator('.tiptap.page-document p:not([role])').first().click()
	await page.keyboard.press('ControlOrMeta+a')
	await page.keyboard.type('New')
	await expect(onItsWay(page)).toBeHidden()
	await expect(page.getByText('The picture stopped uploading')).toBeVisible()
})

test('several files let go on the panel are all added', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	const buffers = [await pictureFile(page), await pictureFile(page, 'image/jpeg', 80, 40)]
	await openBox(page)
	await box(page).evaluate(
		(panel, files) => {
			const data = new DataTransfer()
			for (const base64 of files) {
				const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
				data.items.add(new File([bytes], 'loaves.jpg', { type: 'image/jpeg' }))
			}
			panel.dispatchEvent(
				new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }),
			)
		},
		buffers.map((buffer) => buffer.toString('base64')),
	)
	await expect(picturesIn(page)).toHaveCount(2)
})

test("a file let go beside the page doesn't open in its place", async ({ page }) => {
	await openPage(page)
	const isTaken = await page.evaluate(() => {
		const data = new DataTransfer()
		data.items.add(new File(['%PDF'], 'prices.pdf', { type: 'application/pdf' }))
		return !document.body.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }),
		)
	})
	expect(isTaken).toBe(true)
})

test('an SVG is sent as it is, and put in with its own size', async ({ page }) => {
	const sent = await takePictures(page)
	await openPage(page)
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><circle r="20" /></svg>'
	const file = { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) }
	await openBox(page)
	await choose(page, file)
	await expect(picturesIn(page)).toHaveCount(1)
	expect(await doc(page)).toContainEqual(placed({ width: 120, height: 60 }))
	expect(sent).toMatchObject([{ name: 'logo.svg', width: '120', height: '60' }])
	expect(await page.evaluate(() => window.lastPicture!.text())).toBe(svg)
})

test('an SVG over the limit, or not one at all, is refused in words', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	await openBox(page)
	await choose(page, {
		name: 'logo.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.alloc(3_000_001, ' '),
	})
	await expect(onItsWay(page).getByRole('alert')).toHaveText('logo.svg is over 3 MB')
	await onItsWay(page).getByRole('button', { name: 'Remove' }).click()
	await page.locator('.tiptap.page-document:focus').waitFor()
	await page.keyboard.type('/image')
	await page.keyboard.press('Enter')
	await choose(page, {
		name: 'logo.svg',
		mimeType: 'image/svg+xml',
		buffer: Buffer.from('no drawing'),
	})
	await expect(onItsWay(page).getByRole('alert')).toHaveText(
		"logo.svg isn't a picture this browser can open",
	)
})

test('what a browser cannot use is said with the file it is', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	await openBox(page)
	await choose(page, {
		name: 'IMG_1.HEIC',
		mimeType: 'image/heic',
		buffer: Buffer.from('not opened here'),
	})
	await expect(onItsWay(page).getByRole('alert')).toHaveText(
		"IMG_1.HEIC is an iPhone's HEIC photo, which this browser can't open: choose a JPEG",
	)
	await onItsWay(page).getByRole('button', { name: 'Remove' }).click()
	// A GIF of one pixel, and more after its end than can be sent.
	const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')
	// The keys go back to the page.
	await page.locator('.tiptap.page-document:focus').waitFor()
	await page.keyboard.type('/image')
	await page.keyboard.press('Enter')
	await choose(page, {
		name: 'party.gif',
		mimeType: 'image/gif',
		buffer: Buffer.concat([gif, Buffer.alloc(3_000_001)]),
	})
	await expect(onItsWay(page).getByRole('alert')).toHaveText(
		"party.gif moves, so it can't be made smaller, and it's over 3 MB",
	)
})

test('leaving with a picture on its way asks first', async ({ page }) => {
	await takePictures(page, { ready: held().ready })
	await openPage(page)
	const buffer = await pictureFile(page)
	// Dropped, so the page itself has no change.
	await dropFiles(page, [buffer])
	await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
	await page.getByRole('button', { name: 'Exit' }).click()
	await expect(page.getByRole('dialog')).toContainText('Leave without saving your changes?')
})

// Lets a file go over the second line's start, as the browser's own drop does.
const dropFiles = (page: Page, buffers: Buffer[]) =>
	page.evaluate(
		(files) => {
			const data = new DataTransfer()
			for (const base64 of files) {
				const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
				data.items.add(new File([bytes], 'loaves.jpg', { type: 'image/jpeg' }))
			}
			const line = document.querySelectorAll('.tiptap.page-document p')[1]!
			const { left, top } = line.getBoundingClientRect()
			line.dispatchEvent(
				new DragEvent('drop', {
					bubbles: true,
					cancelable: true,
					dataTransfer: data,
					clientX: left + 20,
					clientY: top + 3,
				}),
			)
		},
		buffers.map((buffer) => buffer.toString('base64')),
	)
const pasteFile = (page: Page, buffer: Buffer, html = '') =>
	page.evaluate(
		([base64, html]) => {
			const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
			const data = new DataTransfer()
			data.items.add(new File([bytes], 'image.png', { type: 'image/png' }))
			if (html) data.setData('text/html', html)
			document.querySelector('.tiptap.page-document')!.dispatchEvent(
				new ClipboardEvent('paste', {
					bubbles: true,
					cancelable: true,
					clipboardData: data,
				}),
			)
		},
		[buffer.toString('base64'), html] as const,
	)

test('a picture dropped goes between blocks, never into a word', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page)
	await dropFiles(page, [buffer])
	await expect(picturesIn(page)).toHaveCount(1)
	expect(await doc(page)).toEqual(['First line', placed(), 'Second line'])
	await expect(page.getByText('This paste lost')).toBeHidden()
})

test('of several, the next still answers once the first is in', async ({ page }) => {
	await takePictures(page, { hold: { width: '80', until: held().ready } })
	await openPage(page)
	const large = await pictureFile(page)
	const small = await pictureFile(page, 'image/jpeg', 80, 40)
	await dropFiles(page, [large, small])
	await expect(picturesIn(page)).toHaveCount(1)
	await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
	await onItsWay(page).getByRole('button', { name: 'Cancel' }).click()
	await expect(onItsWay(page)).toBeHidden()
	expect(await doc(page)).toEqual(['First line', placed(), 'Second line'])
})

test('changing or deleting the block after it leaves a picture on its way', async ({ page }) => {
	const { ready, arrive } = held()
	await takePictures(page, { ready })
	await openPage(page)
	await dropFiles(page, [await pictureFile(page)])
	await expect(onItsWay(page).getByRole('status')).toHaveText('Uploading…')
	const change = (name: 'setHeading' | 'deleteHeading') =>
		page.evaluate((name) => {
			const { editor } =
				document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			const { commands } = editor!
			if (name === 'setHeading') commands.setNode('heading', { level: 1 })
			else commands.deleteNode('heading')
		}, name)
	await page.locator('.tiptap.page-document p').last().click()
	await change('setHeading')
	await expect(page.locator('.tiptap.page-document h1')).toHaveCount(1)
	await expect(onItsWay(page)).toBeVisible()
	await change('deleteHeading')
	await expect(page.locator('.tiptap.page-document h1')).toHaveCount(0)
	await expect(onItsWay(page)).toBeVisible()
	arrive()
	await expect(picturesIn(page)).toHaveCount(1)
	expect((await doc(page)).slice(0, 2)).toEqual(['First line', placed()])
})

test('a picture pasted straight after another goes after it', async ({ page }) => {
	await takePictures(page)
	await openPage(page)
	const first = await pictureFile(page, 'image/png', 100, 50)
	const second = await pictureFile(page, 'image/png', 80, 40)
	await page.locator('.tiptap.page-document p').first().click()
	await page.keyboard.press('End')
	await page.keyboard.press('Enter')
	await pasteFile(page, first)
	await expect(picturesIn(page)).toHaveCount(1)
	await pasteFile(page, second)
	await expect(picturesIn(page)).toHaveCount(2)
	expect(await doc(page)).toEqual([
		'First line',
		placed({ width: 100, height: 50 }),
		placed({ width: 80, height: 40 }),
		'Second line',
	])
})

test('words copied from a spreadsheet are pasted as words into the description', async ({
	page,
}) => {
	const sent = await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page, 'image/png', 100, 50)
	await openBox(page)
	const isTaken = await box(page)
		.getByLabel('Describe it')
		.evaluate((field, base64) => {
			const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
			const data = new DataTransfer()
			data.items.add(new File([bytes], 'image.png', { type: 'image/png' }))
			data.setData('text/html', '<table><tr><td>Two loaves</td></tr></table>')
			data.setData('text/plain', 'Two loaves')
			return !field.dispatchEvent(
				new ClipboardEvent('paste', {
					bubbles: true,
					cancelable: true,
					clipboardData: data,
				}),
			)
		}, buffer.toString('base64'))
	expect(isTaken, 'left to the browser, which pastes the words').toBe(false)
	await expect(box(page)).toBeVisible()
	expect(sent).toEqual([])
})

test('a picture that failed is asked about when leaving', async ({ page }) => {
	await takePictures(page, { refuse: 1 })
	await openPage(page)
	await dropFiles(page, [await pictureFile(page)])
	await expect(onItsWay(page).getByRole('alert')).toBeVisible()
	// The code can't hold it either.
	await page.getByRole('button', { name: 'Code view' }).click()
	await expect(page.getByText("A picture didn't upload: try it again or remove it")).toBeVisible()
	await expect(onItsWay(page)).toBeVisible()
	await page.getByRole('button', { name: 'Exit' }).click()
	await expect(page.getByRole('dialog')).toContainText('Leave without saving your changes?')
})

test('a picture pasted is added; a table copied with a picture of itself pastes as a table', async ({
	page,
}) => {
	const sent = await takePictures(page)
	await openPage(page)
	const buffer = await pictureFile(page, 'image/png', 100, 50)
	await page.locator('.tiptap.page-document p').first().click()
	await pasteFile(page, buffer, '<img src="https://example.com/a.png">')
	await expect(picturesIn(page)).toHaveCount(1)
	expect(await doc(page)).toEqual([
		'First line',
		placed({ width: 100, height: 50 }),
		'Second line',
	])
	await page.locator('.tiptap.page-document p').last().click()
	await pasteFile(page, buffer, '<table><tr><td>1</td><td>2</td></tr></table>')
	await expect(page.locator('.tiptap.page-document table')).toHaveCount(1)
	expect(sent).toHaveLength(1)
})

test('a web address is used from there, with the size the picture has', async ({ page }) => {
	const sent = await takePictures(page)
	await openPage(page)
	await page.route('https://pictures.test/loaf.svg', (route) =>
		route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"/>',
		}),
	)
	await openBox(page)
	await box(page).getByLabel("Or a picture's web address").fill('https://pictures.test/loaf.svg')
	await page.keyboard.press('Enter')
	await expect(picturesIn(page)).toHaveCount(1)
	expect((await doc(page))[1]).toEqual({
		src: 'https://pictures.test/loaf.svg',
		alt: null,
		width: 640,
		height: 480,
	})
	expect(sent).toEqual([])
})

test('a picture deleted while another replaces it takes the upload with it', async ({ page }) => {
	await takePictures(page, { ready: held().ready })
	await openPage(page, {
		'adminPages.getBySlug': {
			...storedPage('bakery', 'Bakery', [
				paragraph('First line'),
				{ type: 'image', attrs: { src: '/placeholders/bauhaus-400x300.svg', alt: 'Old' } },
			]),
			pageId: 7,
			version: 1,
		},
	})
	const buffer = await pictureFile(page)
	// Clicked once it can be seen: Playwright scrolls the page each time it tries again, which can
	// leave the picture's toolbar above the window.
	await expect(picturesIn(page)).toBeVisible()
	await picturesIn(page).click()
	await page.getByRole('button', { name: 'Replace picture' }).click()
	const picker = page.waitForEvent('filechooser')
	await page
		.getByRole('group', { name: 'Replace picture' })
		.getByRole('button', { name: 'Choose a picture' })
		.click()
	await (await picker).setFiles({ name: 'new.jpg', mimeType: 'image/jpeg', buffer })
	await expect(onItsWay(page)).toBeVisible()
	await picturesIn(page).click()
	await page.keyboard.press('Delete')
	await expect(onItsWay(page)).toBeHidden()
	expect((await doc(page)).filter((block) => typeof block !== 'string')).toEqual([])
})

test('a picture replaced keeps its description, and the toolbar changes it', async ({ page }) => {
	await takePictures(page)
	await openPage(page, {
		'adminPages.getBySlug': {
			...storedPage('bakery', 'Bakery', [
				{
					type: 'image',
					attrs: {
						src: '/placeholders/bauhaus-400x300.svg',
						alt: 'Old words',
						width: 400,
						height: 300,
					},
				},
				paragraph('First line'),
			]),
			pageId: 7,
			version: 1,
		},
	})
	const buffer = await pictureFile(page)
	const picture = page.locator('.tiptap.page-document img[draggable]')
	await picture.click()
	await page.getByRole('button', { name: 'Replace picture' }).click()
	const replacing = page.getByRole('group', { name: 'Replace picture' })
	const picker = page.waitForEvent('filechooser')
	await replacing.getByRole('button', { name: 'Choose a picture' }).click()
	await (await picker).setFiles({ name: 'new.jpg', mimeType: 'image/jpeg', buffer })
	await expect(picture).toHaveAttribute('src', `/uploads/${ID}`)
	expect(await doc(page)).toEqual([placed({ alt: 'Old words' }), 'First line'])

	await picture.click()
	await page.getByRole('button', { name: 'Picture description' }).click()
	await page.getByLabel('Describe it').fill('New words')
	await page.keyboard.press('Enter')
	expect((await doc(page))[0]).toEqual(placed({ alt: 'New words' }))

	// Decoration instead, and Undo brings the words back.
	await page.getByRole('button', { name: 'Picture description' }).click()
	await page.getByLabel("It's only decoration").check()
	expect((await doc(page))[0]).toEqual(placed({ alt: '' }))
	await page.keyboard.press('Escape')
	await page.getByRole('button', { name: 'Undo' }).click()
	expect((await doc(page))[0]).toEqual(placed({ alt: 'New words' }))
})

// ─── The ones uploaded before ────────────────────────────────────────────

const uploaded = (n: number, over: object = {}) => ({
	pictureId: `3f2b8c1e-0000-4000-8000-00000000010${n}`,
	name: `picture-${n}.webp`,
	description: `Picture ${n}`,
	bytes: 310_000,
	width: 1200,
	height: 900,
	createdAt: new Date('2026-12-20T12:00:00Z'),
	...over,
})

test('a picture uploaded before is put on the page, with its own description', async ({ page }) => {
	const sent = await takePictures(page)
	await openPage(page, {
		'adminPictures.list': { pictures: [uploaded(1), uploaded(2)], next: null },
	})
	await openBox(page)
	await box(page).getByRole('button', { name: 'Your pictures' }).click()
	const sheet = page.getByRole('dialog', { name: 'Your pictures' })
	// Its Close is in reach, over the editor's bars.
	await sheet.getByRole('button', { name: 'Close' }).click()
	await expect(sheet).toBeHidden()
	await page.keyboard.type('/image')
	await page.keyboard.press('Enter')
	await box(page).getByRole('button', { name: 'Your pictures' }).click()
	await sheet.getByRole('button', { name: 'picture-2.webp' }).click()
	await expect(sheet).toBeHidden()
	await expect(picturesIn(page)).toHaveCount(1)
	expect(await doc(page)).toEqual([
		'First line',
		{
			src: `/uploads/${uploaded(2).pictureId}`,
			alt: 'Picture 2',
			width: 1200,
			height: 900,
		},
		'Second line',
	])
	expect(sent).toEqual([])
})

// The Pictures page, over a list a delete takes from.
async function openPictures(page: Page) {
	let pictures = [uploaded(1), uploaded(2)]
	const asked: { search: string; isUnused: boolean }[] = []
	const deleted: string[] = []
	await takePictures(page)
	await fakeReplies(page, {
		'session.get': { name: 'Admin', email: 'admin@example.test', roles: ['admin'] },
		'adminPictures.list': (_, input) => {
			const { search, isUnused } = input as { search: string; isUnused: boolean }
			asked.push({ search, isUnused })
			return {
				pictures: pictures.filter(
					({ name }) => name.includes(search) && (!isUnused || name.includes('2')),
				),
				next: null,
			}
		},
		'adminPictures.space': () => ({ pictures: pictures.length, bytes: 620_000 }),
		'adminPictures.uses': (_, input) =>
			(input as { pictureId: string }).pictureId === uploaded(1).pictureId
				? {
						pages: [
							{ pageId: 1, name: 'Home', slug: 'home' },
							{ pageId: 2, name: 'About us', slug: 'about-us' },
						],
						entries: [{ id: 'siteLogo', label: 'Logo' }],
					}
				: { pages: [], entries: [] },
		'adminPictures.delete': (_, input) => {
			const { pictureId } = input as { pictureId: string }
			deleted.push(pictureId)
			pictures = pictures.filter((picture) => picture.pictureId !== pictureId)
			return { pictureId }
		},
	})
	await page.goto('/admin/pictures')
	await page.getByRole('heading', { name: 'Pictures', level: 1 }).waitFor()
	return { asked, deleted }
}
const card = (page: Page, n: number) => page.getByRole('button', { name: `picture-${n}.webp` })

test('the Pictures page searches, and shows those not used', async ({ page }) => {
	const { asked } = await openPictures(page)
	await expect(page.getByText('2 pictures, 620 kB')).toBeVisible()
	await expect(card(page, 1)).toBeVisible()
	await page.getByLabel('Search names and descriptions').fill('picture-1')
	await expect(card(page, 2)).toBeHidden()
	await expect(card(page, 1)).toBeVisible()
	await page.getByLabel('Search names and descriptions').fill('none')
	await expect(page.getByText('No pictures match.')).toBeVisible()
	await page.getByLabel('Search names and descriptions').fill('')
	await page.getByRole('button', { name: 'Not used' }).click()
	await expect(card(page, 1)).toBeHidden()
	await expect(card(page, 2)).toBeVisible()
	expect(asked.at(-1)).toEqual({ search: '', isUnused: true })
})

test('a picture in use says where, pages and data, with no way to delete it; one not used is deleted once sure', async ({
	page,
}) => {
	const { deleted } = await openPictures(page)
	await card(page, 1).click()
	const first = page.getByRole('dialog', { name: 'picture-1.webp' })
	await expect(first.getByRole('heading', { name: 'Used on 2 pages' })).toBeVisible()
	await expect(first.getByRole('link', { name: 'About us' })).toHaveAttribute(
		'href',
		'/editor/about-us',
	)
	await expect(first.getByText("Used in the site's data: Logo")).toBeVisible()
	await expect(first.getByRole('link', { name: 'Logo' })).toHaveAttribute('href', '/admin/data')
	await expect(first.getByRole('button', { name: 'Delete' })).toBeHidden()

	await card(page, 2).click()
	const second = page.getByRole('dialog', { name: 'picture-2.webp' })
	await second.getByRole('button', { name: 'Delete' }).click()
	const question = page.getByRole('dialog', { name: /for good\?/ })
	await question.getByRole('button', { name: 'Cancel' }).click()
	expect(deleted).toEqual([])
	await second.getByRole('button', { name: 'Delete' }).click()
	await question.getByRole('button', { name: 'Delete for good' }).click()
	await expect(second).toBeHidden()
	await expect(card(page, 2)).toBeHidden()
	expect(deleted).toEqual([uploaded(2).pictureId])
	await expect(page.getByLabel('Search names and descriptions')).toBeFocused()
})

test('several are added from the Pictures page, one that is no picture said and passed over', async ({
	page,
}) => {
	await openPictures(page)
	const sent = await takePictures(page)
	const buffer = await pictureFile(page)
	const picker = page.waitForEvent('filechooser')
	await page.getByRole('button', { name: 'Add pictures' }).click()
	await (
		await picker
	).setFiles([
		{ name: 'one.jpg', mimeType: 'image/jpeg', buffer },
		{ name: 'prices.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') },
		{ name: 'two.jpg', mimeType: 'image/jpeg', buffer },
	])
	await expect(page.getByRole('alert')).toContainText(
		"prices.pdf isn't a picture this browser can open",
	)
	await expect.poll(() => sent.map(({ name }) => name)).toEqual(['one.jpg', 'two.jpg'])
	await expect(page.getByText(/^Adding \d/)).toBeHidden()
})

test('pictures dropped on the Pictures page are added, and leaving before they are asks', async ({
	page,
}) => {
	await openPictures(page)
	const { ready, arrive } = held()
	const sent = await takePictures(page, { ready })
	const buffer = await pictureFile(page)
	const drop = (name: string) =>
		page.evaluate(
			([base64, name]) => {
				const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
				const data = new DataTransfer()
				data.items.add(new File([bytes], name, { type: 'image/jpeg' }))
				return !document.body.dispatchEvent(
					new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }),
				)
			},
			[buffer.toString('base64'), name] as const,
		)
	const asksToStay = () =>
		page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
	expect(await asksToStay(), 'nothing to lose yet').toBe(false)
	expect(await drop('one.jpg'), "the file doesn't open in place of the page").toBe(true)
	await expect(page.getByText('Adding 1 of 1…')).toBeVisible()
	await drop('two.jpg')
	await expect(page.getByText('Adding 1 of 2…')).toBeVisible()
	expect(await asksToStay(), 'closing the tab or reloading asks').toBe(true)
	await page.getByRole('link', { name: 'Tags' }).click()
	const question = page.getByRole('dialog', { name: /Leave before/ })
	await question.getByRole('button', { name: 'Cancel' }).click()
	await expect(page).toHaveURL(/\/admin\/pictures$/)
	arrive()
	await expect.poll(() => sent.map(({ name }) => name)).toEqual(['one.jpg', 'two.jpg'])
	await expect(page.getByText(/^Adding \d/)).toBeHidden()
	await page.getByRole('link', { name: 'Tags' }).click()
	await expect(page).toHaveURL(/\/admin\/collections$/)
})

// The address went to the page before as the question showed, and a second Back went past it.
test('Back while the Pictures page asks keeps the address, and Leave goes one page back', async ({
	page,
}) => {
	await openPictures(page)
	await moveTo(page, '/examples/code-page')
	await moveTo(page, '/admin/pictures')
	const { ready, arrive } = held()
	await takePictures(page, { ready })
	const buffer = await pictureFile(page)
	const picker = page.waitForEvent('filechooser')
	await page.getByRole('button', { name: 'Add pictures' }).click()
	await (await picker).setFiles([{ name: 'one.jpg', mimeType: 'image/jpeg', buffer }])
	await expect(page.getByText('Adding 1 of 1…')).toBeVisible()
	const question = page.getByRole('dialog', { name: /Leave before/ })
	for (const why of ['Back, asked', 'Back twice, asked']) {
		await page.goBack()
		await expect(question, why).toBeVisible()
		await settle(page)
		await expect(page, why).toHaveURL(/\/admin\/pictures$/)
	}
	await question.getByRole('button', { name: 'Leave' }).click()
	await expect(page, 'one page back').toHaveURL(/\/examples\/code-page$/)
	arrive()
})
