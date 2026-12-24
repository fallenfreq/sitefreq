import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { drawnShadow, inRgb, settle, steadyRequests } from '../helpers'

// Where the root theme's line sits, and how selected looks
// (docs/design-system/themes/root-theme/parts.md, "Line parts", "Fill parts"): the line lies over
// the element's 1px edge, big or small; an error's or a warning's wholly inside the box; a swatch
// alone keeps a gap, its focus too. A state changes no edge but a field's, which goes clear under
// an error or warning and keeps its width. Selected looks as current does; a coloured chip keeps
// its own text; a selected swatch shows a dot, so focus can show too.

test('the line lies over the edge, an error inside it, and only a field gives up its edge', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await settle(page)

	const measured = await page.evaluate(() => {
		const host = document.createElement('div')
		host.className = 'sf-depth-0'
		document.body.append(host)
		// Text as the pixel drawn: the browser may write one colour in different syntaxes.
		const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
		const drawn = (color: string) => {
			ctx.clearRect(0, 0, 1, 1)
			ctx.fillStyle = color
			ctx.fillRect(0, 0, 1, 1)
			return ctx.getImageData(0, 0, 1, 1).data.join()
		}
		const look = (html: string) => {
			host.innerHTML = html
			const own = getComputedStyle(host.firstElementChild!)
			return {
				line: own.outlineStyle,
				offset: own.outlineOffset,
				width: own.outlineWidth,
				edge: own.borderTopColor,
				edgeWidth: own.borderTopWidth,
				fill: drawn(own.backgroundColor),
				words: drawn(own.color),
			}
		}
		const token = (name: string) => getComputedStyle(host).getPropertyValue(name).trim()
		return {
			edge: token('--sf-stroke-1'),
			targeted: look('<p class="sf-on-targeted">Targeted</p>'),
			targetedChip: look(
				'<button class="sf sf-chip sf-size-xs sf-on-targeted">Large</button>',
			),
			blockWithError: look('<p class="sf-is-error">Wrong</p>'),
			targetedWithError: look('<p class="sf-on-targeted sf-is-error">Wrong</p>'),
			card: look('<div class="sf-depth-1 sf-loudness-1">A card</div>'),
			cardWithError: look('<div class="sf-depth-1 sf-loudness-1 sf-is-error">A card</div>'),
			chip: look('<button class="sf sf-chip sf-size-xs">Large</button>'),
			chipWithWarning: look(
				'<button class="sf sf-chip sf-size-xs sf-is-warning">Large</button>',
			),
			field: look('<input class="sf sf-field" />'),
			fieldWithError: look('<input class="sf sf-field sf-is-error" />'),
			fieldWithWarning: look('<input class="sf sf-field sf-is-warning" />'),
			pickedChip: look('<button class="sf sf-chip sf-size-xs sf-on-selected">Large</button>'),
			current: look('<button class="sf sf-chip sf-size-xs sf-on-current">Large</button>'),
			dangerChip: look('<button class="sf sf-chip sf-variant-danger">Delete</button>'),
			pickedDangerChip: look(
				'<button class="sf sf-chip sf-variant-danger sf-on-selected">Delete</button>',
			),
		}
	})

	// Over the edge on a block and on a small chip.
	expect(measured.targeted.offset).toBe(`-${measured.edge}`)
	expect(measured.targetedChip.offset).toBe(`-${measured.edge}`)
	// An error's line lies wholly inside the box, a thick one too.
	expect(measured.blockWithError.offset).toBe(`-${measured.blockWithError.width}`)
	expect(measured.targetedWithError.offset).toBe(`-${measured.targetedWithError.width}`)
	// A Card's and a chip's edge stay as they are; a field's goes clear, as wide as before.
	expect(measured.cardWithError.edge).toBe(measured.card.edge)
	expect(measured.chipWithWarning.edge).toBe(measured.chip.edge)
	for (const field of [measured.fieldWithError, measured.fieldWithWarning]) {
		expect(field.edge).toBe('rgba(0, 0, 0, 0)')
		expect(field.edgeWidth).toBe(measured.field.edgeWidth)
	}
	// Selected looks as current: its tint, edge and text, and no line; a danger chip keeps its red.
	expect(measured.pickedChip).toMatchObject({
		line: 'none',
		fill: measured.current.fill,
		edge: measured.current.edge,
		words: measured.current.words,
	})
	expect(measured.pickedChip.fill).not.toBe(measured.chip.fill)
	expect(measured.pickedDangerChip.words).toBe(measured.dangerChip.words)
})

// Elements side by side, the smallest spacing apart, as the colour tools set swatches.
const showRow = (page: Page, html: string) =>
	page.evaluate((html) => {
		const host = document.createElement('div')
		host.className = 'sf-depth-0'
		host.style.cssText =
			'position: fixed; inset: 40px auto auto 40px; display: flex; gap: var(--sf-spacing-2xs)'
		host.innerHTML = html
		document.body.append(host)
	}, html)

const SWATCH = 'style="width: 24px; height: 24px; background: teal"'

// Tab to a swatch, as a person does: from the one before it (WebKit on a Mac skips buttons on Tab).
const tabTo = async (page: Page, browserName: string, id: string) => {
	await page
		.locator(`#${id}`)
		.evaluate((el) => (el.previousElementSibling as HTMLElement).focus())
	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
	await expect(page.locator(`#${id}`)).toBeFocused()
}

const lineOf = (target: Locator) =>
	target.evaluate((el) => {
		const own = getComputedStyle(el)
		return { style: own.outlineStyle, color: own.outlineColor, offset: own.outlineOffset }
	})

const hasDot = (target: Locator) =>
	target.evaluate((el) => getComputedStyle(el, '::after').content !== 'none')

test('a selected swatch shows a dot, not a line; under the pointer a swatch has a faint line in the text colour', async ({
	page,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await settle(page)
	await showRow(
		page,
		`<button id="picked" class="sf-swatch sf-on-hover sf-on-selected" ${SWATCH}></button>`
			+ `<button id="other" class="sf-swatch sf-on-hover" ${SWATCH}></button>`,
	)
	const picked = page.locator('#picked')
	const other = page.locator('#other')
	const words = await page.evaluate(() => getComputedStyle(document.body).color)
	const faint = inRgb(words).replace(/^rgb\((.*)\)$/, 'rgba($1, 0.25)')

	await page.mouse.move(0, 0)
	expect((await lineOf(picked)).style).toBe('none')
	expect(await hasDot(picked)).toBe(true)
	expect(await hasDot(other)).toBe(false)

	await other.hover()
	expect(inRgb((await lineOf(other)).color)).toBe(faint)
	await picked.hover()
	expect(inRgb((await lineOf(picked)).color)).toBe(faint)
	expect(await hasDot(picked)).toBe(true)
})

test('a swatch tabbed to has its outline off its colour by the gap; a selected one keeps its dot', async ({
	page,
	browserName,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await settle(page)
	await showRow(
		page,
		`<button id="first" class="sf-swatch sf-on-hover" ${SWATCH}></button>`
			+ `<button id="picked" class="sf-swatch sf-on-hover sf-on-selected" ${SWATCH}></button>`
			+ `<button id="plain" class="sf-swatch sf-on-hover" ${SWATCH}></button>`,
	)
	const gap = await page.evaluate(() =>
		getComputedStyle(document.body).getPropertyValue('--sf-stroke-2').trim(),
	)
	await page.mouse.move(0, 0)

	for (const id of ['plain', 'picked']) {
		await tabTo(page, browserName, id)
		const line = await lineOf(page.locator(`#${id}`))
		expect(line.style, id).toBe('solid')
		expect(line.offset, id).toBe(gap)
	}
	expect(await hasDot(page.locator('#picked'))).toBe(true)
})

test("a swatch's line and focus ring stay off the next swatch; a colour shown in a button doesn't grow it", async ({
	page,
	browserName,
}) => {
	await steadyRequests(page)
	await page.goto('/')
	await settle(page)
	await showRow(
		page,
		`<button id="first" class="sf-swatch sf-on-hover" ${SWATCH}></button>`
			+ `<button id="widest" class="sf-swatch sf-on-hover" ${SWATCH}></button>`
			+ `<button id="next" class="sf-swatch sf-on-hover" ${SWATCH}></button>`
			+ '<button id="shows" class="sf"><span class="sf-swatch" style="display: block; width: 16px; height: 16px"></span></button>',
	)
	// The most a swatch draws round it: tabbed to and under the pointer, the line and the ring.
	await tabTo(page, browserName, 'widest')
	await page.locator('#widest').hover()
	const measured = await page.evaluate(() => {
		const widest = document.getElementById('widest')!
		const own = getComputedStyle(widest)
		const line = parseFloat(own.outlineOffset) + parseFloat(own.outlineWidth)
		const ring = line + parseFloat(own.getPropertyValue('--sf-stroke-2'))
		const shows = document.getElementById('shows')!
		const swatchIn = shows.firstElementChild!.getBoundingClientRect()
		const button = shows.getBoundingClientRect()
		const padding = getComputedStyle(shows)
		return {
			apart:
				document.getElementById('next')!.getBoundingClientRect().left
				- widest.getBoundingClientRect().right,
			line,
			ring,
			shadow: own.boxShadow,
			// The button holds just the colour and its own padding and edge.
			buttonGrows:
				button.width
				- swatchIn.width
				- parseFloat(padding.paddingLeft)
				- parseFloat(padding.paddingRight)
				- parseFloat(padding.borderLeftWidth)
				- parseFloat(padding.borderRightWidth),
		}
	})
	expect(measured.line).toBeGreaterThan(0)
	expect(drawnShadow(measured.shadow), 'the ring').not.toBe('none')
	expect(measured.ring).toBeLessThan(measured.apart)
	expect(measured.buttonGrows).toBe(0)
})

// Guards what works today: focus doesn't take an error's line from a field typed into.
test('a field with an error keeps its line while typed into', async ({ page }) => {
	await steadyRequests(page)
	await page.goto('/')
	await settle(page)
	await showRow(page, '<input id="field" class="sf sf-field sf-is-error" />')
	const field = page.locator('#field')
	const resting = await lineOf(field)
	await field.click()
	await page.keyboard.type('Words')
	expect(resting.style).toBe('dashed')
	expect(await lineOf(field)).toEqual(resting)
})
