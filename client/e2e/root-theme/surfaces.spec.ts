import { expect, test } from '../fixtures'
import { drawnShadow, finishFades, inRgb, steadyRequests } from '../helpers'

// How the root theme draws a surface in a context: floating, a card or an ordinary button is
// solid, with one edge (a button's own border isn't drawn twice); contained, it has no background
// or border; pinned, it is solid, so what scrolls under it doesn't show. A box with a fill keeps
// it instead (fill.spec.ts).

const SURFACES = [
	{ name: 'a card', html: '<div class="sf-depth-2">Card</div>' },
	{ name: 'an ordinary button', html: '<button class="sf sf-loudness-2">Edit</button>' },
	// A button with a surface of its own, as the toolbar's scroll arrow: floating, its own border
	// and floating's edge are one line.
	{ name: 'a button with a surface', html: '<button class="sf sf-depth-2">Up</button>' },
]

const MODES = [
	{ name: 'light', themeClass: '' },
	{ name: 'dark', themeClass: 'theme-dark' },
]

/** The alpha of a computed colour: 1 solid, 0 none. */
const alpha = (color: string) => {
	const parts = /\/\s*([\d.]+)\)$|rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(color)
	return parts ? Number(parts[1] ?? parts[2]) : 1
}

for (const mode of MODES)
	test(`a card or an ordinary button floating, contained or pinned, ${mode.name}`, async ({
		page,
	}) => {
		await steadyRequests(page)
		await page.goto('/')
		const looks = await page.evaluate(
			({ surfaces, modeClass }) => {
				const cases = document.createElement('div')
				cases.className = `${modeClass} sf-depth-1`
				document.body.append(cases)
				const look = (around: string, html: string, classes: string) => {
					const holder = document.createElement('div')
					holder.className = around
					holder.innerHTML = html
					const box = holder.firstElementChild!
					box.classList.add(...classes.split(' '))
					cases.append(holder)
					const style = getComputedStyle(box)
					return {
						background: style.backgroundColor,
						border: style.borderTopColor,
						borderWidth: style.borderTopWidth,
						// A line drawn round the box by its shadow: no offset, no blur, spread only.
						shadowLine: /(^|,\s*|\)\s)0px 0px 0px [1-9]/.test(style.boxShadow),
					}
				}
				return surfaces.map((surface) => ({
					floating: look('', surface.html, 'sf-is-overlay'),
					contained: look('', surface.html, 'sf-is-contained'),
					pinned: look('sf-is-overflow-right', surface.html, 'sl-pin-right'),
				}))
			},
			{ surfaces: SURFACES, modeClass: mode.themeClass },
		)
		SURFACES.forEach((surface, s) => {
			const { floating, contained, pinned } = looks[s]!
			expect.soft(alpha(floating.background), `${surface.name}, floating, solid`).toBe(1)
			expect.soft(floating.borderWidth, `${surface.name}, floating, an edge`).toBe('1px')
			expect
				.soft(alpha(floating.border), `${surface.name}, floating, an edge seen`)
				.toBeGreaterThan(0)
			expect
				.soft(floating.shadowLine, `${surface.name}, floating, no second edge`)
				.toBe(false)
			expect
				.soft(inRgb(contained.background), `${surface.name}, contained`)
				.toBe('rgba(0, 0, 0, 0)')
			expect
				.soft(inRgb(contained.border), `${surface.name}'s border, contained`)
				.toBe('rgba(0, 0, 0, 0)')
			expect.soft(alpha(pinned.background), `${surface.name}, pinned, solid`).toBe(1)
		})
	})

// Under the pointer, a floating box keeps its surface, tinted by the hover, as the tint alone let
// what it floats over show through; one contained in another (the drag handle in the
// toolbar's slot) has no surface, at rest or under the pointer
// (docs/design-system/themes/root-theme/README.md, "Floating boxes").
for (const mode of MODES)
	test(`a floating box under the pointer keeps its surface; a contained one has none, ${mode.name}`, async ({
		page,
	}) => {
		await steadyRequests(page)
		await page.goto('/')
		await page.evaluate((modeClass) => {
			const cases = document.createElement('div')
			cases.className = `${modeClass} sf-depth-1`
			cases.innerHTML = `
				<button id="floating" class="sf sf-depth-2 sf-is-overlay sf-on-hover">Drag</button>
				<button id="contained" class="sf sf-depth-2 sf-is-overlay sf-is-contained sf-on-hover">Drag</button>`
			document.body.prepend(cases)
		}, mode.themeClass)
		const look = (id: string) =>
			page.locator(`#${id}`).evaluate((box) => {
				const style = getComputedStyle(box)
				return {
					surface: style.backgroundColor,
					image: style.backgroundImage,
					edge: style.borderTopColor,
				}
			})
		const hover = async (id: string) => {
			await page.locator(`#${id}`).hover()
			await finishFades(page)
		}

		const floatingAtRest = await look('floating')
		await hover('floating')
		const floatingOver = await look('floating')
		expect.soft(alpha(floatingAtRest.surface), 'floating, at rest, solid').toBe(1)
		expect.soft(alpha(floatingOver.surface), 'floating, under the pointer, solid').toBe(1)
		expect
			.soft(
				floatingOver.image !== 'none'
					|| inRgb(floatingOver.surface) !== inRgb(floatingAtRest.surface),
				'floating, under the pointer, tinted',
			)
			.toBe(true)

		const containedAtRest = await look('contained')
		await hover('contained')
		const containedOver = await look('contained')
		expect
			.soft(inRgb(containedAtRest.surface), 'contained, at rest, no surface')
			.toBe('rgba(0, 0, 0, 0)')
		expect.soft(inRgb(containedAtRest.edge), 'contained, no edge').toBe('rgba(0, 0, 0, 0)')
		expect
			.soft(alpha(containedOver.surface), 'contained, under the pointer, only the tint')
			.toBeLessThan(0.2)
	})

// A box flush with the screen's edge on both sides is a full-bleed box, part of the page's
// surface, so it has no shadow; one flush on one side keeps its shadow, and a stuck bar its stuck
// shadow (docs/design-system/themes/root-theme/README.md, "Full-bleed boxes").
for (const mode of MODES)
	test(`a full-bleed box has no shadow; a side panel and a stuck bar keep theirs, ${mode.name}`, async ({
		page,
	}) => {
		await steadyRequests(page)
		await page.goto('/')
		const shadows = await page.evaluate((modeClass) => {
			const cases = document.createElement('div')
			cases.className = modeClass
			cases.innerHTML = `
				<div id="band" class="sf-depth-1 sf-is-edge-left sf-is-edge-right">Band</div>
				<div id="panel" class="sf-depth-1 sf-is-edge-left">Panel</div>
				<div id="bar" class="sf-depth-1 sf-is-sticky sf-is-edge-left sf-is-edge-right">Bar</div>`
			document.body.prepend(cases)
			const shadow = (id: string) => getComputedStyle(document.getElementById(id)!).boxShadow
			return { band: shadow('band'), panel: shadow('panel'), bar: shadow('bar') }
		}, mode.themeClass)
		expect.soft(drawnShadow(shadows.band), 'a band, no shadow').toBe('none')
		expect.soft(drawnShadow(shadows.panel), 'a side panel, its shadow').not.toBe('none')
		expect.soft(drawnShadow(shadows.bar), 'a stuck bar, its stuck shadow').not.toBe('none')
	})

// What floats with no surface of its own, a caption or a badge, has no edge; a tinted one keeps its
// coloured edge, as any tint does (docs/design-system/themes/root-theme/README.md, "Floating
// boxes").
for (const mode of MODES)
	test(`a caption or a badge that floats has no edge of floating's, ${mode.name}`, async ({
		page,
	}) => {
		await steadyRequests(page)
		await page.goto('/')
		const edges = await page.evaluate((modeClass) => {
			const cases = document.createElement('div')
			cases.className = `${modeClass} sf-depth-1`
			cases.innerHTML = `
				<div id="caption" class="sl-over sf-is-overlay">Caption</div>
				<span id="mark" class="sf-badge sf-is-overlay"></span>
				<span id="tinted" class="sf-counter sf-is-overlay sf-loudness-2 sf-variant-danger">3</span>
				<span id="tinted-still" class="sf-counter sf-loudness-2 sf-variant-danger">3</span>`
			document.body.prepend(cases)
			const edge = (id: string) => {
				const style = getComputedStyle(document.getElementById(id)!)
				return { width: style.borderTopWidth, color: style.borderTopColor }
			}
			return {
				caption: edge('caption'),
				mark: edge('mark'),
				tinted: edge('tinted'),
				tintedStill: edge('tinted-still'),
			}
		}, mode.themeClass)
		expect.soft(edges.caption.width, 'a caption, no edge').toBe('0px')
		expect.soft(edges.mark.width, 'a mark, no edge').toBe('0px')
		expect.soft(edges.tinted, 'a tinted mark, its coloured edge').toEqual(edges.tintedStill)
	})

// Padding gives a fill room: a counter has it only with one, so a quiet count doesn't make its
// button taller than one with text.
test('a counter has padding only with a fill', async ({ page }) => {
	await steadyRequests(page)
	await page.goto('/')
	const sizes = await page.evaluate(() => {
		const cases = document.createElement('div')
		cases.className = 'sf-depth-1'
		cases.innerHTML = `
			<button id="words" class="sf sf-loudness-1 sf-size-xs sf-single-line">Save</button>
			<button id="count" class="sf sf-loudness-1 sf-size-xs sf-single-line"
				><span class="sf-counter sf-single-line sf-loudness-1">9</span></button>
			<span id="loud" class="sf-counter sf-loudness-3">3</span>
			<span id="tinted" class="sf-counter sf-loudness-2 sf-variant-danger">3</span>`
		document.body.prepend(cases)
		const box = (id: string) => document.getElementById(id)!
		return {
			words: box('words').offsetHeight,
			count: box('count').offsetHeight,
			loud: getComputedStyle(box('loud')).paddingTop,
			tinted: getComputedStyle(box('tinted')).paddingTop,
		}
	})
	expect.soft(sizes.count, 'a quiet count, its button as tall as words').toBe(sizes.words)
	expect.soft(sizes.loud, 'a loud counter, padded').not.toBe('0px')
	expect.soft(sizes.tinted, 'a tinted counter, padded').not.toBe('0px')
})

// A loud button's faint edge is in its text's colour, as its fill is the text colour; it goes with
// the fill, so floating or contained keeps it (docs/design-system/themes/root-theme/parts.md, "Fill
// parts").
for (const mode of MODES)
	test(`a loud button keeps its faint edge floating or contained, ${mode.name}`, async ({
		page,
	}) => {
		await steadyRequests(page)
		await page.goto('/')
		const edges = await page.evaluate((modeClass) => {
			const cases = document.createElement('div')
			cases.className = `${modeClass} sf-depth-1`
			cases.innerHTML = `
				<button id="still" class="sf sf-loudness-3">Go</button>
				<button id="floating" class="sf sf-loudness-3 sf-depth-2 sf-is-overlay">Go</button>
				<button id="contained" class="sf sf-loudness-3 sf-is-contained">Go</button>`
			document.body.prepend(cases)
			const edge = (id: string) =>
				getComputedStyle(document.getElementById(id)!).borderTopColor
			return {
				still: edge('still'),
				floating: edge('floating'),
				contained: edge('contained'),
			}
		}, mode.themeClass)
		expect.soft(edges.floating, 'floating, its faint edge').toBe(edges.still)
		expect.soft(edges.contained, 'contained, its faint edge').toBe(edges.still)
	})
