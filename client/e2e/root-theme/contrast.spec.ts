import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { settle, steadyRequests } from '../helpers'

// What the root theme draws on its surfaces can be seen (docs/design-system/essentials/colour.md,
// "Fill and ink"; docs/design-system/themes/root-theme/README.md, "Edges", "Coloured text"): a
// line, a field's edge or its cursor reaches 3:1 on what's behind it, text 4.5:1 (WCAG 1.4.11,
// 1.4.3). A targeted line is a hint and isn't measured
// (docs/design-system/themes/root-theme/parts.md, "Line parts"). Measured from what the browser
// draws, in light and dark, with the theme class on <html> as the app sets it, and with a real
// pointer over the element (and pressing it) where a case says so.

const MODES = [
	{ name: 'light', dark: false },
	{ name: 'dark', dark: true },
]

type Part = 'outline' | 'edge' | 'cursor' | 'link' | 'words' | 'hint'
type Pointer = 'over' | 'pressing'

// Each case on every surface it occurs on: the page and a bar or Card (depth 1), and, but for a
// block's lines, which are only ever in the page, a menu (depth 2) and a modal (depth 3) (owner,
// 2026-11-28).
const SURFACES = [
	{ name: 'the page', depth: 'sf-depth-0', inPage: true },
	{ name: 'a bar', depth: 'sf-depth-1', inPage: true },
	{ name: 'a menu', depth: 'sf-depth-2', inPage: false },
	{ name: 'a modal', depth: 'sf-depth-3', inPage: false },
]

const CASES: {
	name: string
	html: string
	part: Part
	least: number
	/** Where dark falls short of `least`, an accepted limit: what it reaches. */
	leastInDark?: number
	pointer?: Pointer
	inPage?: boolean
}[] = [
	{
		name: "a picked block's words, on its tint",
		html: '<p class="sf-on-selected">Picked</p>',
		part: 'words',
		least: 4.5,
		inPage: true,
	},
	{
		name: "a picked block's warning line",
		html: '<p class="sf-on-selected sf-is-warning">Warned</p>',
		part: 'outline',
		least: 3,
		inPage: true,
	},
	{
		name: "a picked block's error line",
		html: '<p class="sf-on-selected sf-is-error">Wrong</p>',
		part: 'outline',
		least: 3,
		inPage: true,
	},
	{
		name: "a block's warning line",
		html: '<p class="sf-is-warning">Warned</p>',
		part: 'outline',
		least: 3,
		inPage: true,
	},
	{
		name: "a block's error line",
		html: '<p class="sf-is-error">Wrong</p>',
		part: 'outline',
		least: 3,
		inPage: true,
	},
	{
		name: "a field's error line",
		html: '<input class="sf sf-field sf-is-error" />',
		part: 'outline',
		least: 3,
	},
	{
		name: "a field's edge at rest",
		html: '<input class="sf sf-field" />',
		part: 'edge',
		least: 3,
	},
	{
		name: "the code box's edge at rest",
		html: '<div class="sf-content-frame hljs">code</div>',
		part: 'edge',
		least: 3,
	},
	{
		name: "a field's cursor, which shows its focus",
		html: '<input class="sf sf-field" />',
		part: 'cursor',
		least: 3,
	},
	{
		name: "a field's hint",
		html: '<input class="sf sf-field" placeholder="Untitled" />',
		part: 'hint',
		least: 4.5,
	},
	// Quiet is dimmed, never past what can be read (docs/design-system/themes/root-theme/parts.md,
	// "Text parts").
	{
		name: 'quiet words',
		html: '<button class="sf sf-loudness-1">Back</button>',
		part: 'words',
		least: 4.5,
	},
	{
		name: 'a quiet icon',
		html: '<span class="material-symbols-rounded sf-icon sf-loudness-1">close</span>',
		part: 'words',
		least: 3,
	},
	// Quiet doesn't fade a colour, its text or its icon
	// (docs/design-system/themes/root-theme/parts.md, "Text parts").
	...(
		[
			['brand', 'primary'],
			['red', 'danger'],
			['amber', 'warning'],
			['green', 'success'],
			['blue', 'info'],
		] as const
	).flatMap(([colour, variant]) => [
		{
			name: `quiet ${colour} words`,
			html: `<button class="sf sf-loudness-1 sf-variant-${variant}">Back</button>`,
			part: 'words' as const,
			least: 4.5,
		},
		{
			name: `a quiet ${colour} icon`,
			html: `<span class="material-symbols-rounded sf-icon sf-loudness-1 sf-variant-${variant}">close</span>`,
			part: 'words' as const,
			least: 3,
		},
	]),
	{
		name: 'a drag handle',
		html: '<div class="sf sf-drag-handle">⠿</div>',
		part: 'words',
		least: 3,
	},
	{
		name: "a table row's drag handle, a bar that is all edge",
		html: '<button class="sf sf-drag-handle sf-depth-2 sf-is-overlay sf-flush"></button>',
		part: 'edge',
		least: 3,
	},
	// Coloured text (docs/design-system/themes/root-theme/README.md, "Coloured text"): red, the
	// darkest, as an error's message or a menu's Delete row.
	{
		name: 'red words',
		html: '<p class="sf-variant-danger">Enter a full email address.</p>',
		part: 'words',
		least: 4.5,
	},
	{
		name: 'a link in a paragraph',
		html: '<p>Read <a class="sf" href="#">more</a></p>',
		part: 'link',
		least: 4.5,
	},
	{
		name: "a menu's parent item, on a page under it",
		html: '<button class="sf sf-is-contained sf-on-ancestor">Collections</button>',
		part: 'words',
		least: 4.5,
	},
	{
		name: 'a current red avatar at loudness 2',
		html: '<span class="sf-avatar sf-loudness-2 sf-variant-danger sf-on-current">AB</span>',
		part: 'words',
		least: 4.5,
	},
	{
		name: "a menu's parent item at loudness 2",
		html: '<button class="sf sf-loudness-2 sf-on-ancestor">Collections</button>',
		part: 'words',
		least: 4.5,
	},
	{
		name: "a menu's parent item on a loud brand button",
		html: '<button class="sf sf-loudness-3 sf-variant-primary sf-on-ancestor">Collections</button>',
		part: 'words',
		least: 4.5,
	},
	{
		name: 'words on a loud brand button',
		html: '<button class="sf sf-loudness-3 sf-variant-primary">Save</button>',
		part: 'words',
		least: 4.5,
	},
	{
		name: 'words on a loud warning button',
		html: '<button class="sf sf-loudness-3 sf-variant-warning">Check</button>',
		part: 'words',
		least: 4.5,
	},
	// Featured's tint is the strongest of the tints: its text pressed, its darkest step, and a link
	// on it at rest.
	{
		name: 'words on a featured tint, pressed',
		html: '<button class="sf sf-loudness-2 sf-variant-featured sf-on-hover sf-on-active">Go</button>',
		part: 'words',
		least: 4.5,
		pointer: 'pressing',
	},
	{
		name: 'a link on a featured tint',
		html: '<div class="sf-loudness-2 sf-variant-featured"><p>Read <a class="sf" href="#">more</a></p></div>',
		part: 'link',
		least: 4.5,
	},
	// Selected keeps a fill's own text (docs/design-system/themes/root-theme/parts.md, "Text parts").
	{
		name: 'words on a picked loud brand button',
		html: '<button class="sf sf-loudness-3 sf-variant-primary sf-on-selected">Save</button>',
		part: 'words',
		least: 4.5,
	},
	// Current never takes a fill away, so its text stays on it.
	{
		name: 'words on a loud red button that is on',
		html: '<button class="sf sf-loudness-3 sf-variant-danger sf-on-current">Delete</button>',
		part: 'words',
		least: 4.5,
	},
	// Under the pointer a loud thing is dark, so its text is light, fill or none.
	{
		name: 'words on a loud link under the pointer',
		html: '<a class="sf sf-button sf-loudness-3 sf-on-hover sf-on-active">Go</a>',
		part: 'words',
		least: 4.5,
		pointer: 'over',
	},
	// Current, it keeps the brand's text on its tint under the pointer: hover × loud alone would
	// give light text there (1:1).
	{
		name: 'words on a loud link that is on, under the pointer',
		html: '<a class="sf sf-button sf-loudness-3 sf-on-hover sf-on-current">Go</a>',
		part: 'words',
		least: 4.5,
		pointer: 'over',
	},
	// Under the pointer and pressed, a colour's text steps towards the text colour, so it keeps
	// 4.5:1 on the tint (docs/design-system/themes/root-theme/parts.md, "Text parts"): a coloured
	// button, one that is on, a plain thing that is on, and a menu's parent item. Dark's red and blue
	// pressed on a menu or modal fall short, an accepted limit (seed.ts).
	...(
		[
			['brand', 'primary'],
			['red', 'danger'],
			['amber', 'warning'],
			['green', 'success'],
			['blue', 'info'],
		] as const
	).flatMap(([colour, variant]) =>
		(['over', 'pressing'] as const).flatMap((pointer) => {
			const how = pointer === 'over' ? 'under the pointer' : 'pressed'
			const state = pointer === 'over' ? 'sf-on-hover' : 'sf-on-hover sf-on-active'
			return [
				{
					name: `quiet ${colour} words, ${how}`,
					html: `<button class="sf sf-loudness-1 sf-is-contained sf-variant-${variant} ${state}">Back</button>`,
					part: 'words' as const,
					least: 4.5,
					leastInDark:
						pointer === 'pressing' && (variant === 'danger' || variant === 'info')
							? 3.5
							: undefined,
					pointer,
				},
				{
					name: `${colour} words that are on, ${how}`,
					html: `<button class="sf sf-is-contained sf-variant-${variant} sf-on-current ${state}">Bold</button>`,
					part: 'words' as const,
					least: 4.5,
					pointer,
				},
			]
		}),
	),
	...(['over', 'pressing'] as const).flatMap((pointer) => {
		const how = pointer === 'over' ? 'under the pointer' : 'pressed'
		const state = pointer === 'over' ? 'sf-on-hover' : 'sf-on-hover sf-on-active'
		return [
			{
				name: `a plain thing that is on, ${how}`,
				html: `<button class="sf sf-is-contained sf-on-current ${state}">Bold</button>`,
				part: 'words' as const,
				least: 4.5,
				pointer,
			},
			{
				name: `a menu's parent item, ${how}`,
				html: `<button class="sf sf-is-contained sf-on-ancestor ${state}">Collections</button>`,
				part: 'words' as const,
				least: 4.5,
				pointer,
			},
		]
	}),
	// A loud fill fades under the pointer and pressed; a colour whose text is as light or as dark as
	// the page fades towards the page's text, so its text keeps 4.5:1 (parts.md, "Fill parts").
	...(['primary', 'danger', 'warning', 'success', 'info'] as const).flatMap((variant) =>
		(['over', 'pressing'] as const).map((pointer) => ({
			name: `words on a loud ${variant} button, ${pointer === 'over' ? 'under the pointer' : 'pressed'}`,
			html: `<button class="sf sf-loudness-3 sf-variant-${variant} ${pointer === 'over' ? 'sf-on-hover' : 'sf-on-hover sf-on-active'}">Save</button>`,
			part: 'words' as const,
			least: 4.5,
			pointer,
		})),
	),
	{
		name: 'words on a loud link being pressed',
		html: '<a class="sf sf-button sf-loudness-3 sf-on-hover sf-on-active">Go</a>',
		part: 'words',
		least: 4.5,
		pointer: 'pressing',
	},
]

// Each case is drawn alone in a box of its own, of the surface given, kept in view so the pointer
// reaches it.
const show = (page: Page, html: string, depth = 'sf-depth-0') =>
	page.evaluate(
		([markup, depth]) => {
			let box = document.getElementById('contrast-case')
			if (!box) {
				box = document.createElement('div')
				box.id = 'contrast-case'
				box.style.cssText = 'position: fixed; inset: 40% auto auto 40%; z-index: 2147483647'
				document.body.append(box)
			}
			box.className = depth!
			box.innerHTML = markup!
		},
		[html, depth] as const,
	)

// The pointer away, over the case, or pressing it; then any fade the theme starts is finished, so
// what's measured is what the pointer leaves, not a step on the way.
const putPointer = async (page: Page, pointer: Pointer | undefined) => {
	await page.mouse.move(0, 0)
	if (pointer) await page.hover('#contrast-case > *')
	if (pointer === 'pressing') await page.mouse.down()
	await page.evaluate(() => {
		for (const animation of document.getAnimations()) animation.finish()
	})
	await settle(page)
}

const measure = (page: Page, part: Part) =>
	page.evaluate((part) => {
		// The browser's own colour maths: paint each colour over the last, and read the pixel
		// back, so any colour syntax and any alpha come out as sRGB.
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = 1
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!
		const paint = (colors: string[]) => {
			for (const color of colors) {
				ctx.fillStyle = color
				ctx.fillRect(0, 0, 1, 1)
			}
			return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
		}
		const luminance = (rgb: number[]) => {
			const [r, g, b] = rgb.map((v) => {
				const c = v / 255
				return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
			})
			return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
		}
		const ratio = (a: number[], b: number[]) => {
			const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y)
			return (hi! + 0.05) / (lo! + 0.05)
		}
		// What's behind: every background from the page down to this element, laid one over
		// the other, as a loud fill under the pointer or pressed is see-through.
		const behind = (el: Element | null) => {
			const backgrounds: string[] = []
			for (; el; el = el.parentElement)
				backgrounds.unshift(getComputedStyle(el).backgroundColor)
			return ['rgb(255 255 255)', ...backgrounds]
		}

		const box = document.getElementById('contrast-case')!.firstElementChild as HTMLElement
		let color: string
		let under: string[]
		if (part === 'outline') {
			const own = getComputedStyle(box)
			// No line drawn: nothing to see. A line wholly inside the box (an error's or a warning's)
			// lies on the box's own background; one reaching past it, on what the box sits on.
			color = own.outlineStyle === 'none' ? 'transparent' : own.outlineColor
			const inside = parseFloat(own.outlineOffset) + parseFloat(own.outlineWidth) <= 0
			under = behind(inside ? box : box.parentElement)
		} else if (part === 'cursor') {
			// In the field, on its own background; with no colour of its own, its text's.
			box.focus()
			const own = getComputedStyle(box)
			color = own.caretColor === 'auto' ? own.color : own.caretColor
			under = behind(box)
		} else if (part === 'hint') {
			color = getComputedStyle(box, '::placeholder').color
			under = behind(box)
		} else if (part === 'edge') {
			color = getComputedStyle(box).borderTopColor
			under = behind(box.parentElement)
		} else {
			const el = part === 'link' ? box.querySelector('a')! : box
			color = getComputedStyle(el).color
			under = behind(el)
		}
		return ratio(paint([...under, color]), paint(under))
	}, part)

// A check for each surface, side by side: a case waits up to a tenth of a second for the pointer and
// the fades, so all of them in one check run out of time.
for (const mode of MODES)
	for (const surface of SURFACES)
		test(`lines, focus edges and text can be seen on ${surface.name}, ${mode.name}`, async ({
			page,
		}) => {
			await steadyRequests(page)
			await page.goto('/')
			await page.evaluate(
				(dark) => document.documentElement.classList.toggle('theme-dark', dark),
				mode.dark,
			)
			await settle(page)

			for (const c of CASES) {
				if (c.inPage && !surface.inPage) continue
				await show(page, c.html, surface.depth)
				await putPointer(page, c.pointer)
				const measured = await measure(page, c.part)
				if (c.pointer === 'pressing') await page.mouse.up()
				const least = (mode.dark && c.leastInDark) || c.least
				expect
					.soft(measured, `${c.name}, on ${surface.name}: ${measured.toFixed(2)}:1`)
					.toBeGreaterThanOrEqual(least)
			}
		})

// Under the pointer, coloured text steps towards the text colour but stays its colour, and a
// count in the colour inside the button steps with them: the editor's amber "Next warning" and
// its count (docs/design-system/themes/root-theme/parts.md, "Text parts").
for (const mode of MODES)
	test(`a colour's text steps together under the pointer, ${mode.name}`, async ({ page }) => {
		await steadyRequests(page)
		await page.goto('/')
		await page.evaluate(
			(dark) => document.documentElement.classList.toggle('theme-dark', dark),
			mode.dark,
		)
		await show(
			page,
			'<button class="sf sf-loudness-1 sf-variant-warning sf-is-contained sf-on-hover">Next <span class="sf-counter sf-loudness-1 sf-variant-warning">3</span></button>',
		)
		// The button's text, its count's and plain text's colour, as sRGB pixels.
		const colours = () =>
			page.evaluate(() => {
				const button = document.getElementById('contrast-case')!.firstElementChild!
				const ctx = document.createElement('canvas').getContext('2d')!
				const pixel = (color: string) => {
					ctx.fillStyle = `rgb(from ${color} r g b / 1)`
					ctx.fillRect(0, 0, 1, 1)
					return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
				}
				return {
					words: pixel(getComputedStyle(button).color),
					count: pixel(getComputedStyle(button.querySelector('.sf-counter')!).color),
					plain: pixel(getComputedStyle(document.body).color),
				}
			})
		const apart = (a: number[], b: number[]) =>
			Math.max(...a.map((channel, i) => Math.abs(channel - b[i]!)))

		await putPointer(page, undefined)
		const atRest = await colours()
		await putPointer(page, 'over')
		const over = await colours()
		expect(apart(over.words, atRest.words), 'the words step').toBeGreaterThan(5)
		expect(apart(over.words, over.plain), 'and stay amber').toBeGreaterThan(40)
		// The same colour, give or take a step of rounding in a channel.
		expect(apart(over.count, over.words), 'the count steps with them').toBeLessThanOrEqual(1)
	})

// A selected swatch's dot shows on any colour the tools offer: one of its two parts, the surface
// inside or the text colour round it, reaches 3:1 against the swatch (WCAG 1.4.11). Every colour
// the theme has, in light and dark.
for (const mode of MODES)
	test(`a selected swatch's dot can be seen on every colour, ${mode.name}`, async ({ page }) => {
		await steadyRequests(page)
		await page.goto('/')
		await page.evaluate(
			(dark) => document.documentElement.classList.toggle('theme-dark', dark),
			mode.dark,
		)
		await settle(page)
		const measured = await page.evaluate(() => {
			const ctx = document
				.createElement('canvas')
				.getContext('2d', { willReadFrequently: true })!
			const pixel = (color: string) => {
				ctx.clearRect(0, 0, 1, 1)
				ctx.fillStyle = color
				ctx.fillRect(0, 0, 1, 1)
				return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
			}
			const luminance = (rgb: number[]) => {
				const [r, g, b] = rgb.map((v) => {
					const c = v / 255
					return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
				})
				return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
			}
			const ratio = (a: number[], b: number[]) => {
				const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y)
				return (hi! + 0.05) / (lo! + 0.05)
			}
			// The theme's colours: its tokens that hold one (three numbers), as now resolved.
			const root = getComputedStyle(document.documentElement)
			const colours = [...root].filter(
				(name) =>
					name.startsWith('--sf-')
					&& /^\d+ \d+ \d+$/.test(root.getPropertyValue(name).trim()),
			)

			const host = document.createElement('div')
			host.className = 'sf-depth-0'
			host.innerHTML =
				'<button class="sf-swatch sf-on-selected" style="width: 24px; height: 24px"></button>'
			document.body.append(host)
			const swatch = host.firstElementChild as HTMLElement
			return colours.map((name) => {
				swatch.style.background = `rgb(var(${name}))`
				const dot = getComputedStyle(swatch, '::after')
				const under = pixel(getComputedStyle(swatch).backgroundColor)
				return {
					name,
					// No dot drawn: nothing to see.
					best:
						dot.content === 'none'
							? 0
							: Math.max(
									ratio(pixel(dot.backgroundColor), under),
									ratio(pixel(dot.borderTopColor), under),
								),
				}
			})
		})
		expect(measured.length).toBeGreaterThan(10)
		for (const { name, best } of measured)
			expect.soft(best, `on ${name}: ${best.toFixed(2)}:1`).toBeGreaterThanOrEqual(3)
	})
