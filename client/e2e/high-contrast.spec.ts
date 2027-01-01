import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { finishFades, steadyRequests, useTheme } from './helpers'

// High contrast (Windows' forced colours) swaps every colour for the person's own and keeps only
// lines and text. What must still show there does, under every theme
// (docs/design-system/themes/README.md, "High contrast"): current and selected in the person's
// selection colours, all inside them too, the switch's knob and its icon, a track's filled part, a
// swatch's colour, and focus.

test.use({ forcedColors: 'active' })

const open = async (page: Page, path: string, themeClass: string | null) => {
	await steadyRequests(page)
	await page.goto(path)
	await useTheme(page, themeClass)
	await finishFades(page)
}

// The person's colours, as the browser resolves them.
const personsColours = (page: Page) =>
	page.evaluate(() => {
		const probe = document.createElement('div')
		probe.style.cssText =
			'forced-color-adjust: none; background: Highlight; color: HighlightText; outline-color: CanvasText; border-color: Canvas'
		document.body.append(probe)
		const own = getComputedStyle(probe)
		const colours = {
			selection: own.backgroundColor,
			selectionWords: own.color,
			text: own.outlineColor,
			background: own.borderTopColor,
		}
		probe.remove()
		return colours
	})

const look = (target: Locator) =>
	target.evaluate((el) => {
		const own = getComputedStyle(el)
		return { fill: own.backgroundColor, words: own.color }
	})

// Elements wearing the classes, in a box on the page.
const show = (page: Page, html: string) =>
	page.evaluate((html) => {
		const host = document.createElement('div')
		host.className = 'sf-depth-0'
		host.style.cssText =
			'position: fixed; inset: 40px auto auto 40px; z-index: 2147483647; display: flex; gap: 16px'
		host.innerHTML = html
		document.body.append(host)
	}, html)

test('current and selected are filled with the selection colour, their text too', async ({
	page,
	themeClass,
}) => {
	await open(page, '/examples/code-page', themeClass)
	const colours = await personsColours(page)
	await show(
		page,
		'<button id="chip" class="sf sf-chip">Large</button>'
			+ '<button id="picked-chip" class="sf sf-chip sf-on-selected">Small <span id="picked-words">S</span></button>'
			+ '<ul class="sl-stack"><li id="row" class="sf-menu-item sf-is-contained">Heading</li>'
			+ '<li id="current-row" class="sf-menu-item sf-is-contained sf-on-current">Paragraph</li></ul>',
	)
	await finishFades(page)
	const selected = { fill: colours.selection, words: colours.selectionWords }

	// The page you're on, in the site's bar, beside one you aren't.
	const bar = page.getByRole('navigation', { name: 'Main' })
	const shown = (target: Locator) => target.filter({ visible: true })
	const here = shown(bar.getByRole('link', { name: 'A page in code', exact: true }))
	await expect(here).toHaveAttribute('aria-current', 'page')
	expect(await look(here)).toEqual(selected)
	expect(await look(shown(bar.getByRole('button', { name: 'Collections' })))).not.toEqual(
		selected,
	)

	expect(await look(page.locator('#picked-chip'))).toEqual(selected)
	expect((await look(page.locator('#picked-words'))).words).toBe(colours.selectionWords)
	expect(await look(page.locator('#chip'))).not.toEqual(selected)
	expect(await look(page.locator('#current-row'))).toEqual(selected)
	expect(await look(page.locator('#row'))).not.toEqual(selected)

	// And the text is drawn: the browser can put a backplate behind it that hides it.
	for (const [what, target] of [
		['the page you’re on', here],
		['a picked chip', page.locator('#picked-chip')],
		['a current row', page.locator('#current-row')],
	] as const)
		expect(await letterEdges(page, target, colours), `${what}: its words show`).toBeGreaterThan(
			8,
		)
})

/**
 * How many times, along its busiest row of pixels, a capture of `target` goes from the selection
 * colour to its text's colour and back: many where text is drawn on the fill, a couple where a
 * backplate covers it.
 */
const letterEdges = async (
	page: Page,
	target: Locator,
	colours: { selection: string; selectionWords: string },
) =>
	page.evaluate(
		async ({ png, colours }) => {
			const image = new Image()
			image.src = `data:image/png;base64,${png}`
			await image.decode()
			const canvas = document.createElement('canvas')
			canvas.width = image.width
			canvas.height = image.height
			const ctx = canvas.getContext('2d', { willReadFrequently: true })!
			const rgb = (color: string) => {
				ctx.fillStyle = color
				ctx.fillRect(0, 0, 1, 1)
				return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
			}
			const fill = rgb(colours.selection)
			const words = rgb(colours.selectionWords)
			ctx.drawImage(image, 0, 0)
			const data = ctx.getImageData(0, 0, image.width, image.height).data
			const distance = (i: number, to: number[]) =>
				Math.abs(data[i]! - to[0]!)
				+ Math.abs(data[i + 1]! - to[1]!)
				+ Math.abs(data[i + 2]! - to[2]!)
			let most = 0
			for (let y = 0; y < image.height; y++) {
				let edges = 0
				let last: boolean | null = null
				for (let x = 0; x < image.width; x++) {
					const i = (y * image.width + x) * 4
					const isWords = distance(i, words) < distance(i, fill)
					if (last !== null && isWords !== last) edges++
					last = isWords
				}
				most = Math.max(most, edges)
			}
			return most
		},
		{ png: (await target.screenshot()).toString('base64'), colours },
	)

test("the switch's knob shows, on and off, and its icon when on", async ({ page, themeClass }) => {
	await open(page, '/examples/code-page', themeClass)
	const colours = await personsColours(page)
	const toggle = page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('switch', { name: 'Dark mode' })
	const knob = toggle.locator('[aria-hidden="true"]').last()
	const middle = async () => {
		await page.mouse.move(0, 0)
		await finishFades(page)
		return middleOf(page, knob)
	}

	// Off: the knob is drawn in the text colour on the background (the browser puts its icon on a
	// backplate in the background colour).
	const off = await middle()
	expect(share(off, colours.text, colours.background, colours.background)).toBeGreaterThan(0.1)

	// On: the knob is drawn on the selection fill, and its icon on the knob. The page is dark now, and
	// a person's colours can differ there (a Mac's do).
	await toggle.click()
	const on = await middle()
	const dark = await personsColours(page)
	expect((await look(toggle)).fill).toBe(dark.selection)
	expect(share(on, dark.selectionWords, dark.selection, dark.background)).toBeGreaterThan(0.3)
	const knobFill = rgbOf(dark.selectionWords, dark.background)
	const drawnOn = on.filter((pixel) => near(pixel, knobFill) > 40).length / on.length
	expect(drawnOn, 'its icon').toBeGreaterThan(0.05)
})

/** The pixels of the middle half of a capture of `target`, as [r, g, b] each. */
const middleOf = async (page: Page, target: Locator) => {
	const box = (await target.boundingBox())!
	const png = await page.screenshot({
		clip: {
			x: box.x + box.width / 4,
			y: box.y + box.height / 4,
			width: box.width / 2,
			height: box.height / 2,
		},
	})
	return pixelsOf(page, png)
}

const pixelsOf = (page: Page, png: Buffer) =>
	page.evaluate(async (base64) => {
		const image = new Image()
		image.src = `data:image/png;base64,${base64}`
		await image.decode()
		const canvas = document.createElement('canvas')
		canvas.width = image.width
		canvas.height = image.height
		const ctx = canvas.getContext('2d')!
		ctx.drawImage(image, 0, 0)
		const data = ctx.getImageData(0, 0, image.width, image.height).data
		const pixels: number[][] = []
		for (let i = 0; i < data.length; i += 4) pixels.push([data[i]!, data[i + 1]!, data[i + 2]!])
		return pixels
	}, png.toString('base64'))

/** [r, g, b] of a computed colour (rgb() or rgba()), laid on the opaque colour `on`. */
const rgbOf = (color: string, on: string): number[] => {
	const [r, g, b, a = 1] = color.match(/[\d.]+/g)!.map(Number)
	const under = a < 1 ? rgbOf(on, on) : [0, 0, 0]
	return [r!, g!, b!].map((c, i) => c * a + under[i]! * (1 - a))
}

const near = (pixel: number[], to: number[]) =>
	Math.hypot(pixel[0]! - to[0]!, pixel[1]! - to[1]!, pixel[2]! - to[2]!)

/** The share of `pixels` nearer colour `is` than colour `not`, both laid on `on`. */
const share = (pixels: number[][], is: string, not: string, on: string) =>
	pixels.filter((p) => near(p, rgbOf(is, on)) < near(p, rgbOf(not, on))).length / pixels.length

/**
 * The pixels of a capture of `target` that aren't one of `colours` or a blend of two of them (a
 * letter's soft edge): a colour the person didn't choose.
 */
const othersIn = async (page: Page, target: Locator, colours: string[], on: string) => {
	const pixels = await pixelsOf(page, await target.screenshot())
	const ends = colours.map((color) => rgbOf(color, on))
	const fromBlend = (p: number[], a: number[], b: number[]) => {
		const ab = [0, 1, 2].map((c) => b[c]! - a[c]!)
		const length = ab.reduce((sum, d) => sum + d * d, 0)
		const t = length
			? Math.min(
					1,
					Math.max(
						0,
						[0, 1, 2].reduce((sum, c) => sum + (p[c]! - a[c]!) * ab[c]!, 0) / length,
					),
				)
			: 0
		return near(
			p,
			[0, 1, 2].map((c) => a[c]! + t * ab[c]!),
		)
	}
	return pixels.filter((p) =>
		ends.every((a, i) => ends.every((b, j) => j < i || fromBlend(p, a, b) > 24)),
	).length
}

test('a track shows how full it is', async ({ page, themeClass }) => {
	await open(page, '/about', themeClass)
	const colours = await personsColours(page)
	await show(
		page,
		'<div id="track" class="sf-track sf-boundary" style="inline-size: 200px; block-size: 12px; overflow: clip">'
			+ '<div class="sf-bg-primary_ink" style="inline-size: 50%; block-size: 100%"></div></div>',
	)
	await finishFades(page)
	const filled = await middleOf(page, page.locator('#track > div'))
	expect(share(filled, colours.text, colours.background, colours.background)).toBeGreaterThan(0.9)
})

test('inside current and selected, all is drawn in the selection colours', async ({
	page,
	themeClass,
}) => {
	await open(page, '/examples/code-page', themeClass)
	const colours = await personsColours(page)
	await show(
		page,
		'<button id="counted" class="sf sf-chip sf-on-selected">Small <span class="sf-counter sf-loudness-3 sf-variant-primary">3</span></button>'
			+ '<button id="loud" class="sf sf-loudness-3 sf-variant-danger sf-on-current">On <span class="sf-counter sf-loudness-1 sf-variant-warning">2</span></button>'
			+ '<ul class="sl-stack"><li id="iconed" class="sf-menu-item sf-is-contained sf-on-current"><span class="sf-icon material-symbols-rounded">notes</span> Paragraph</li></ul>'
			+ '<button id="erred" class="sf sf-chip sf-on-selected sf-is-error">Wrong</button>',
	)
	await page.mouse.move(0, 0)
	await finishFades(page)
	// The page around them shows at their corners.
	const allowed = [colours.selection, colours.selectionWords, colours.background]
	for (const [what, id] of [
		['a count in a picked chip', 'counted'],
		['a count in a loud button that is on', 'loud'],
		['an icon in a current row', 'iconed'],
		['a picked chip with an error', 'erred'],
	] as const)
		expect(
			await othersIn(page, page.locator(`#${id}`), allowed, colours.background),
			what,
		).toBeLessThan(4)
})

test('a line on a selected element shows, and tabbing to it shows too', async ({
	page,
	themeClass,
	browserName,
}) => {
	await open(page, '/examples/code-page', themeClass)
	await show(
		page,
		'<button id="before" class="sf">Before</button>'
			+ '<button id="picked" class="sf sf-chip sf-on-selected">Small</button>'
			+ '<button id="erred" class="sf sf-chip sf-on-selected sf-is-error">Small</button>',
	)
	await page.mouse.move(0, 0)
	await finishFades(page)
	const erred = page.locator('#erred')
	const withLine = await erred.screenshot()
	await erred.evaluate((el) => el.classList.remove('sf-is-error'))
	await finishFades(page)
	expect(
		await changedPixels(page, withLine, await erred.screenshot()),
		'its line',
	).toBeGreaterThan(20)
	await erred.evaluate((el) => el.classList.add('sf-is-error'))

	// WebKit on a Mac skips buttons on Tab.
	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
	await page.locator('#before').focus()
	for (const target of [page.locator('#picked'), erred]) {
		await finishFades(page)
		const atRest = await target.screenshot()
		await page.keyboard.press(tab)
		await expect(target).toBeFocused()
		await finishFades(page)
		const focused = await target.screenshot()
		expect(await changedPixels(page, atRest, focused), 'tabbed to').toBeGreaterThan(20)
	}
})

test('a swatch keeps its colour, with no line under the pointer', async ({ page, themeClass }) => {
	await open(page, '/examples/code-page', themeClass)
	await show(
		page,
		'<button id="swatch" class="sf-swatch sf-on-hover" style="width: 24px; height: 24px; background: rgb(0, 128, 128)"></button>',
	)
	const swatch = page.locator('#swatch')
	expect((await look(swatch)).fill).toBe('rgb(0, 128, 128)')
	await swatch.hover()
	await finishFades(page)
	expect(await swatch.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')
})

// Guards what works today: the line takes a button's outline, and focus's ring past it is a
// shadow, which high contrast doesn't draw; the browser draws a focused outline in the person's
// highlight colour, so focus still shows.
test('a button with a warning, tabbed to, looks different from one at rest', async ({
	page,
	themeClass,
	browserName,
}) => {
	await open(page, '/examples/code-page', themeClass)
	await show(
		page,
		'<button id="before" class="sf">Before</button><button id="warned" class="sf sf-is-warning">Check</button>',
	)
	const warned = page.locator('#warned')
	const atRest = await warned.screenshot()
	await page.locator('#before').focus()
	// WebKit on a Mac skips buttons on Tab.
	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
	await expect(warned).toBeFocused()
	await finishFades(page)
	const focused = await warned.screenshot()
	expect(await changedPixels(page, atRest, focused)).toBeGreaterThan(20)
})

// Its edge changes colour for focus elsewhere, which the person's colours take over.
test('a frame looks different while what is in it has focus', async ({ page, themeClass }) => {
	await open(page, '/examples/code-page', themeClass)
	await show(
		page,
		'<div id="frame" class="sf-content-frame sf-on-focus-within" style="overflow: clip"><div id="typed" contenteditable="true" style="caret-color: transparent">code</div></div>',
	)
	const around = async () => {
		await finishFades(page)
		const { x, y, width, height } = (await page.locator('#frame').boundingBox())!
		return page.screenshot({
			clip: { x: x - 4, y: y - 4, width: width + 8, height: height + 8 },
		})
	}
	const atRest = await around()
	await page.locator('#typed').focus()
	expect(await changedPixels(page, atRest, await around())).toBeGreaterThan(100)
})

// Root shows it with its cursor alone elsewhere, as a text area's.
test('a field for code, typed in, looks different from one at rest', async ({
	page,
	themeClass,
	browserName,
}) => {
	test.skip(browserName === 'webkit', 'Safari has no high contrast of its own to draw it in')
	await open(page, '/examples/code-page', themeClass)
	await show(
		page,
		'<div id="typed" class="sf-field sf-code-block" contenteditable="true" style="caret-color: transparent; margin: 1rem">code</div>',
	)
	const target = page.locator('#typed')
	const around = async () => {
		await finishFades(page)
		const { x, y, width, height } = (await target.boundingBox())!
		return page.screenshot({
			clip: { x: x - 6, y: y - 6, width: width + 12, height: height + 12 },
		})
	}
	const atRest = await around()
	await target.focus()
	expect(await changedPixels(page, atRest, await around())).toBeGreaterThan(100)
})

/** How many pixels differ clearly between two captures of the same size. */
const changedPixels = (page: Page, a: Buffer, b: Buffer) =>
	page.evaluate(
		async ([a, b]) => {
			const pixels = async (base64: string) => {
				const image = new Image()
				image.src = `data:image/png;base64,${base64}`
				await image.decode()
				const canvas = document.createElement('canvas')
				canvas.width = image.width
				canvas.height = image.height
				const ctx = canvas.getContext('2d')!
				ctx.drawImage(image, 0, 0)
				return ctx.getImageData(0, 0, image.width, image.height).data
			}
			const [one, two] = [await pixels(a!), await pixels(b!)]
			let changed = 0
			for (let i = 0; i < one.length; i += 4)
				if (Math.max(...[0, 1, 2].map((c) => Math.abs(one[i + c]! - two[i + c]!))) > 64)
					changed++
			return changed
		},
		[a.toString('base64'), b.toString('base64')] as const,
	)
