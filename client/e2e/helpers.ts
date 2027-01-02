import type { Locator, Page } from '@playwright/test'
import type { TiptapEditorHTMLElement } from '@tiptap/vue-3'
import { readFileSync } from 'node:fs'
import superjson from 'superjson'
import { expect } from './fixtures'

export interface Box {
	left: number
	right: number
	top: number
	bottom: number
	width: number
	height: number
}

// ─── The stylesheet ─────────────────────────────────────────────────────

let cssText: string | undefined
/**
 * The stylesheet the checks use: built from the seed by globalSetup.ts, or SF_SYSTEM_CSS=<file>
 * to check another (an old copy, or a change) without touching the database.
 */
function stylesheet(): string {
	const file = process.env['SF_SYSTEM_CSS'] ?? process.env['SF_TEST_STYLESHEET']
	if (!file) throw new Error('No stylesheet: globalSetup.ts sets SF_TEST_STYLESHEET')
	return (cssText ??= readFileSync(file, 'utf8'))
}

/** The collapse breakpoints in px by name (xs, sm, md…), read from the stylesheet. */
export function breakpoints(): Record<string, number> {
	const found: Record<string, number> = {}
	for (const [, px, name] of stylesheet().matchAll(
		/@container \(width <= (\d+)px\) \{[^}]*?\.sl-collapse-([a-z0-9]+)/g,
	))
		found[name!] = Number(px)
	for (const name of ['xs', 'sm', 'md'])
		if (!found[name]) throw new Error(`No ${name} breakpoint in the stylesheet`)
	return found
}

/**
 * Page shell widths the layout checks run at: as wide as the window, then below sm and xs. The
 * document inside is narrower by the shell's margins, so below sm stays below sm.
 */
export function shellWidths(): { name: string; px: number | null }[] {
	const { sm, xs } = breakpoints() as { sm: number; xs: number }
	return [
		{ name: 'wide', px: null },
		{ name: 'just below sm', px: sm - 40 },
		{ name: 'just below xs', px: xs - 20 },
	]
}

// ─── Opening pages ──────────────────────────────────────────────────────

/**
 * Keep pages the same from run to run: the stylesheet above, placeholder images served locally
 * at their stated size, and video embeds left empty.
 */
export async function steadyRequests(page: Page): Promise<void> {
	repliesGiven.delete(page)
	const css = stylesheet()
	await page.route('**/styles/sf-system*', (route) =>
		route.fulfill({ contentType: 'text/css', body: css }),
	)
	await page.route('https://placehold.co/**', (route) => {
		const [, width = '100', height = '100'] = /\/(\d+)x(\d+)/.exec(route.request().url()) ?? []
		return route.fulfill({
			contentType: 'image/svg+xml',
			body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ccc"/></svg>`,
		})
	})
	await page.route('https://www.youtube.com/**', (route) =>
		route.fulfill({ contentType: 'text/html', body: '' }),
	)
}

/**
 * Put a theme on the page (its theme class on <html>), and wait for its font, which moves the page when
 * it arrives; null leaves the root theme.
 */
export async function useTheme(page: Page, themeClass: string | null): Promise<void> {
	if (themeClass)
		await page.evaluate((name) => document.documentElement.classList.add(name), themeClass)
	// The page asks for the font as it's next drawn.
	await settle(page)
	await page.evaluate(async () => {
		await document.fonts.ready
	})
	await settle(page)
}

/**
 * Wait for the font a box shows its text in, so it's measured at its size: `document.fonts.ready`
 * can resolve before the box asks for its font, which then loads after.
 */
export const fontLoaded = (box: Locator) =>
	box.evaluate(async (el) => {
		const words =
			el instanceof HTMLInputElement ? el.value || el.placeholder : (el.textContent ?? '')
		await document.fonts.load(getComputedStyle(el).font, words || ' ')
	})

/** Open the editor with a seeded document ('tests' or the demo, 'true') and wait for it to settle. */
export async function openSeeded(
	page: Page,
	seed: 'tests' | 'true',
	lastSelector: string,
	themeClass: string | null,
): Promise<void> {
	await steadyRequests(page)
	await page.goto(`/editor?seed=${seed}`)
	await page.locator(lastSelector).waitFor({ state: 'attached' })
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

export const openTests = (page: Page, themeClass: string | null) =>
	openSeeded(page, 'tests', '#align-cluster-x-end-last', themeClass)

/**
 * Narrow the page shell the document sits in to `px`, as a narrower screen would; null: as wide
 * as the window. The document keeps its margins inside it.
 */
export async function setShellWidth(page: Page, px: number | null): Promise<void> {
	await page.evaluate((px) => {
		const shell = document
			.querySelector('.tiptap.page-document')
			?.closest<HTMLElement>('.page-shell')
		if (!shell) throw new Error('setShellWidth: the document is not in a page shell')
		shell.style.maxWidth = px === null ? '' : `${px}px`
	}, px)
	await settle(page)
}

/** Wait two frames, so layout and anything reacting to it have run. */
export async function settle(page: Page): Promise<void> {
	await page.evaluate(
		() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
	)
}

// Colours fade (a control's, and the whole page's when its theme changes), and what appears fades or
// slides in; measure what they settle on. Finishing one can start another, so it goes on until none
// are left. One that never ends (a spinner) can't be finished, so it's left running. A theme's change
// cross-fades from the next frame, and what appears starts moving once it loses sf-is-entering, so it
// waits for those first.
export const finishFades = async (page: Page) => {
	await settle(page)
	await page.evaluate(async () => {
		for (let frame = 0; frame < 20 && document.querySelector('.sf-is-entering'); frame++)
			await new Promise(requestAnimationFrame)
		const ending = () =>
			document
				.getAnimations()
				.filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)))
		for (let round = 0; round < 20 && ending().length > 0; round++) {
			for (const animation of ending()) animation.finish()
			await new Promise(requestAnimationFrame)
		}
	})
	await settle(page)
}

/** Go to `path` as the site nav does: moving between pages without loading the app again. */
export async function moveTo(page: Page, path: string): Promise<void> {
	// Once the app is there: it's mounted when its first page is ready, after the page has loaded.
	await page.waitForFunction(() => document.querySelector('#app')?.hasAttribute('data-v-app'))
	await page.evaluate(
		(path) =>
			(
				document.querySelector('#app') as any
			).__vue_app__.config.globalProperties.$router.push(path),
		path,
	)
}

/**
 * Put `text` on the clipboard from a text box outside the editor, so a later copy that does
 * nothing reads back as `text` (the clipboard outlives a check).
 */
export async function setClipboard(page: Page, text: string): Promise<void> {
	await page.evaluate((text) => {
		const box = document.createElement('textarea')
		box.value = text
		document.body.append(box)
		box.select()
		document.execCommand('copy')
		box.remove()
	}, text)
}

/** What copying the current selection puts on the clipboard, read back by pasting it outside the editor. */
export async function copiedText(page: Page): Promise<string> {
	await page.keyboard.press('ControlOrMeta+c')
	await page.evaluate(() => {
		const box = document.createElement('textarea')
		box.id = 'pasted-copy'
		box.style.cssText = 'position: fixed; inset: 0 auto auto 0'
		document.body.append(box)
		box.focus()
	})
	await page.keyboard.press('ControlOrMeta+v')
	const text = await page.locator('#pasted-copy').inputValue()
	await page.locator('#pasted-copy').evaluate((box) => box.remove())
	return text.replace(/\s+/g, ' ').trim()
}

/**
 * What the app's own code logs from now on, of these kinds ('error' also takes uncaught errors),
 * as "kind: text". The browser's own messages have the page's address, not the app's code's.
 */
export function appMessages(page: Page, kinds: string[]): string[] {
	const messages: string[] = []
	page.on('console', (message) => {
		if (kinds.includes(message.type()) && message.location().url.includes('/assets/'))
			messages.push(`${message.type()}: ${message.text()}`)
	})
	if (kinds.includes('error'))
		page.on('pageerror', (error) => messages.push(`error: ${error.message}`))
	return messages
}

// ─── Measuring ──────────────────────────────────────────────────────────

export const box = (target: Locator): Promise<Box> =>
	target.evaluate((el) => {
		const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
		return { left, right, top, bottom, width, height }
	})

/** Two lengths the same to within 1px: browsers place boxes at fractions of one. */
export const near = (a: number, b: number, what: string): void =>
	expect(Math.abs(a - b), `${what}: ${a} against ${b}`).toBeLessThanOrEqual(1)

const margins = (target: Locator) =>
	target.evaluate((el) => {
		const s = getComputedStyle(el)
		return {
			top: parseFloat(s.marginTop),
			right: parseFloat(s.marginRight),
			bottom: parseFloat(s.marginBottom),
			left: parseFloat(s.marginLeft),
		}
	})

/**
 * A badge placed over `on` (sl-over), held to two of its sides: its edges there, less its own
 * margin, the theme's (a floating badge overhangs by it).
 */
export async function expectOnCorner(
	mark: Locator,
	on: Box,
	sides: { x: 'left' | 'right'; y: 'top' | 'bottom' },
	what: string,
): Promise<void> {
	const at = await box(mark)
	const margin = await margins(mark)
	expect(at.width, `${what}: the theme draws the mark`).toBeGreaterThan(0)
	if (sides.x === 'left') near(at.left, on.left + margin.left, `${what}, left`)
	else near(at.right, on.right - margin.right, `${what}, right`)
	if (sides.y === 'top') near(at.top, on.top + margin.top, `${what}, top`)
	else near(at.bottom, on.bottom - margin.bottom, `${what}, bottom`)
}

/** How many columns a grid has; 1 means its items are stacked. */
export const columnCount = (target: Locator): Promise<number> =>
	target.evaluate(
		(el) =>
			getComputedStyle(el)
				.gridTemplateColumns.split(' ')
				.filter((track) => parseFloat(track) > 0).length,
	)

export const isShown = (target: Locator): Promise<boolean> =>
	target.evaluate((el) => el.checkVisibility())

/** The page editor's content, set at once, as a person's edits would leave it. */
export const setPage = (page: Page, html: string) =>
	page.evaluate((html) => {
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.setContent(html)
	}, html)

/** The code view's code box. */
export const codeView = (page: Page) => page.getByRole('textbox', { name: 'Code view' })

/** The page set to `html`, then shown in the code view, the cursor in its code. */
export async function openCodeView(page: Page, html: string) {
	await setPage(page, html)
	await page.getByRole('button', { name: 'Code view' }).click()
	await expect(codeView(page)).toBeFocused()
}

/**
 * The box in `target` whose content is cut off sideways, found as the one that scrolls that way:
 * its edges on the page, whether it shows its scrollbars (`none` when hidden), how tall its
 * sideways scrollbar is drawn below its content (0 when drawn over it), and how far it's scrolled.
 */
export const sidewaysScrollIn = (target: Locator) =>
	target.evaluate((el) => {
		const area = [...el.querySelectorAll('*')].find(
			(box) =>
				box.scrollWidth > box.clientWidth
				&& ['auto', 'scroll'].includes(getComputedStyle(box).overflowX),
		)
		if (!area) return null
		const { left, right, top, bottom } = area.getBoundingClientRect()
		return {
			left,
			right,
			top,
			bottom,
			scrollbars: getComputedStyle(area).scrollbarWidth,
			barHeight: (area as HTMLElement).offsetHeight - area.clientHeight,
			scrolled: area.scrollLeft,
		}
	})

export const css = (target: Locator, property: string, pseudo?: string): Promise<string> =>
	target.evaluate(
		(el, [property, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(property!),
		[property, pseudo] as const,
	)

/**
 * A computed value with each sRGB colour in it written as `rgb(r, g, b)`, or `rgba(r, g, b, a)`
 * when it's see-through, its channels in whole numbers: the same colour reads the same whichever
 * form the browser gives it (a theme's relative colour, `rgb(from …)`, computes to
 * `color(srgb …)`).
 */
export const inRgb = (value: string): string =>
	value
		.replace(
			/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/g,
			(_whole: string, r: string, g: string, b: string, alpha: string | undefined) =>
				rgbText(
					[r, g, b].map((channel) => Number(channel) * 255),
					alpha,
				),
		)
		.replace(
			/rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/g,
			(_whole: string, r: string, g: string, b: string, alpha: string | undefined) =>
				rgbText([r, g, b].map(Number), alpha),
		)

/**
 * The layers of a computed `box-shadow` that draw something, colours as `inRgb` writes them, or
 * `none`. A theme may write a list whose layers draw nothing (see-through, or no offset, blur or
 * spread), as a shadow list can't hold `none`: what's drawn is what a person sees.
 */
export const drawnShadow = (value: string): string => {
	if (value === 'none') return 'none'
	const drawn = inRgb(value)
		.split(/,(?![^(]*\))/)
		.map((layer) => layer.trim())
		.filter((layer) => {
			if (/rgba\([^)]*, 0\)/.test(layer)) return false
			const lengths = layer.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? []
			return lengths.some((length) => parseFloat(length) !== 0)
		})
	return drawn.length ? drawn.join(', ') : 'none'
}

const rgbText = (channels: number[], alpha: string | undefined) => {
	const [r, g, b] = channels.map(Math.round)
	const a = alpha === undefined ? 1 : Number(Number(alpha).toFixed(3))
	return a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`
}

/**
 * The container an element's collapse queries: the nearest one around it, named as the
 * test page names it ('page' or '#id'), with the width the query sees (its content box).
 */
export const measuredBox = (target: Locator): Promise<{ name: string; width: number }> =>
	target.evaluate((el) => {
		let at = el.parentElement
		while (at && getComputedStyle(at).containerType === 'normal') at = at.parentElement
		if (!at) return { name: 'none', width: 0 }
		const style = getComputedStyle(at)
		const width =
			at.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
		const name = at.matches('.tiptap.page-document')
			? 'page'
			: at.id
				? `#${at.id}`
				: at.tagName.toLowerCase()
		return { name, width }
	})

/**
 * What a divide line could look like, for each block inside a block and for a component's own
 * parts. shownOnly leaves out the blocks hidden at this width.
 */
export const dividerLooks = (page: Page, id: string, { shownOnly = false } = {}) =>
	page.locator(`#${id}`).evaluate((root, shownOnly) => {
		const look = (el: Element) => {
			const s = getComputedStyle(el)
			const before = getComputedStyle(el, '::before').content
			const after = getComputedStyle(el, '::after').content
			return [
				s.borderTopStyle,
				s.borderTopWidth,
				s.borderTopColor,
				s.boxShadow,
				s.outlineStyle,
				before,
				after,
			].join(' | ')
		}
		const content = root.querySelector(':scope > [data-node-view-content]')
		const blocks = [...(content ?? root).children].filter(
			(el) => !shownOnly || el.checkVisibility(),
		)
		return {
			items: blocks.map(look),
			ownParts: content ? [...root.children].filter((el) => el !== content).map(look) : [],
		}
	}, shownOnly)

/** How a to-do item lays out its checkbox and its text. */
export const taskItemLayout = (target: Locator) =>
	target.evaluate((item) => {
		const checkbox = item.querySelector(':scope > label')!.getBoundingClientRect()
		const text = item.querySelector(':scope > div')!.getBoundingClientRect()
		return {
			display: getComputedStyle(item).display,
			besideCheckbox: text.left >= checkbox.right && text.top < checkbox.bottom,
			gap: Math.round(text.left - checkbox.right),
		}
	})

/** The width "hide below" and "show below" see in a document: the page's. */
export const pageWidth = (page: Page): Promise<number> =>
	page.locator('.tiptap.page-document').evaluate((doc) => {
		const style = getComputedStyle(doc)
		const width = doc.getBoundingClientRect().width
		return width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
	})

// ─── Selecting ──────────────────────────────────────────────────────────

/** The ProseMirror position of the node with this id, for selecting it. */
export const nodePosition = (page: Page, id: string): Promise<number> =>
	page.evaluate((id) => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		let at = -1
		editor.state.doc.descendants((node, pos) => {
			if (node.attrs?.['id'] === id) at = pos
		})
		return at
	}, id)

/**
 * Select the whole block at a position, in view, and click its breadcrumb, so the
 * toolbar works on it even inside another block.
 */
export async function selectBlockAt(page: Page, at: number): Promise<void> {
	await page.evaluate((at) => {
		const editor =
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!.editor!
		editor.chain().focus().setNodeSelection(at).run()
	}, at)
	await page.locator('.node-path button').last().click()
	// Before clicking, Playwright scrolls the breadcrumb into view, which can move the page (seen
	// under the test theme); a person's click doesn't.
	await page.evaluate((at) => {
		const dom = document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.view.nodeDOM(at)
		if (dom instanceof Element) dom.scrollIntoView({ block: 'center' })
	}, at)
	await settle(page)
	// Its drag handle has moved to it, as a person sees before reaching for it.
	await expect(page.locator('.floating-drag-handle-wrapper')).not.toHaveClass(
		/sf-is-entering|sf-is-leaving/,
	)
}

/**
 * Add the block at a position to the blocks selected together, or take it out, as a person does:
 * select it, then press the toolbar's "Toggle selection".
 */
export async function toggleSelection(page: Page, at: number): Promise<void> {
	await selectBlockAt(page, at)
	await page
		.locator('.floating-toolbar')
		.getByRole('button', { name: 'Toggle selection' })
		.click()
	await settle(page)
}

/** selectBlockAt, for the block with this id. */
export const selectBlock = async (page: Page, id: string): Promise<void> =>
	selectBlockAt(page, await nodePosition(page, id))

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
/** What a call answers: JSON, and dates, which go over the wire as the API sends them (superjson). */
export type Answer = string | number | boolean | null | Date | Answer[] | { [key: string]: Answer }

/** The server refusing a call, as tRPC writes it (api/src/config/trpc.ts). */
export class Refusal {
	constructor(
		readonly code: string,
		readonly message: string,
		readonly zodError: Json = null,
		readonly hostKey: Json = null,
	) {}
	get answer(): Json {
		const { code, message, zodError, hostKey } = this
		return { error: { json: { message, code: -32000, data: { code, zodError, hostKey } } } }
	}
}

/** A faked call's answer: its data, a refusal, or either worked out from the request's address and
 * what the call was sent. */
export type Reply = Answer | Refusal | ((address: string, input: Json) => Answer | Refusal)

/**
 * What an admin's page asks besides what a check is about, answered for every check: the test site's
 * server knows no one, so it would refuse, and the page would say the stylesheet couldn't be updated.
 */
export const adminStartReplies: Record<string, Json> = {
	'siteDesign.rebuildInput': { state: 'built', warnings: { list: [], more: 0 } },
	// Nothing to draw ahead of time: no release is the page's (drawing/redraw.ts).
	'drawings.notCurrent': { releaseStamp: '', publishedThemes: null, pages: [], collections: [] },
	// No page gives a component's setting a value of the saved data (the Data page).
	'adminSiteData.settingUses': [],
}

// What each page's calls are answered with, the latest given first (fakeReplies). It starts again with
// the page's other requests (steadyRequests), which a check sets up afresh once it has taken all away.
const repliesGiven = new WeakMap<Page, Record<string, Reply>[]>()

/**
 * Answer these API calls (by the end of their name) as given, whatever the database holds; other
 * calls go through, to what an earlier `fakeReplies` gave for them or else the API. What an admin's
 * page asks as it starts is answered too (adminStartReplies), unless given here.
 */
export async function fakeReplies(page: Page, given: Record<string, Reply>): Promise<void> {
	const replies = { ...adminStartReplies, ...given }
	const earlier = repliesGiven.get(page) ?? []
	repliesGiven.set(page, [replies, ...earlier])
	await page.route('**/trpc/**', async (route) => {
		const address = route.request().url()
		const calls = new URL(address).pathname.replace('/trpc/', '').split(',')
		const replyIn = (from: Record<string, Reply>, call: string) => {
			const name = Object.keys(from).find((name) => call.endsWith(name))
			return name === undefined ? undefined : { given: from[name] ?? null }
		}
		if (!calls.some((call) => replyIn(replies, call))) return route.fallback()
		// The page sends calls made together as one, so one answered here can bring others with it.
		const faked = calls.map((call) =>
			[replies, ...earlier].map((from) => replyIn(from, call)).find(Boolean),
		)
		// A batch with real calls in it goes to the API for their answers; one of faked calls only
		// never reaches it.
		const answers: unknown[] = faked.every(Boolean) ? [] : await (await route.fetch()).json()
		// A batch's inputs, by place: in its body, or for a read in its address.
		const sent =
			route.request().postData() ?? new URL(address).searchParams.get('input') ?? '{}'
		const inputs: Record<string, { json?: Json } | undefined> = JSON.parse(sent)
		faked.forEach((fake, at) => {
			if (!fake) return
			const { given } = fake
			const reply =
				typeof given === 'function' ? given(address, inputs[at]?.json ?? null) : given
			answers[at] =
				reply instanceof Refusal
					? reply.answer
					: { result: { data: superjson.serialize(reply) } }
		})
		return route.fulfill({ json: answers })
	})
	// A published page with its content isn't a call but the page's own address (T-306): answered
	// from the faked `publicPages.getBySlug`, its stored `contentJson` put in as the server puts it,
	// as it is (api/src/server/storedJson.ts).
	const pageReply = Object.keys(replies).find((name) => 'publicPages.getBySlug'.endsWith(name))
	if (!pageReply) return
	await page.route(PUBLISHED_PAGE_ADDRESS, async (route) => {
		const address = route.request().url()
		const given = replies[pageReply] ?? null
		const reply =
			typeof given === 'function' ? given(address, { slug: slugAsked(address) }) : given
		return route.fulfill(publishedPageAnswer(reply))
	})
}

/** The platform's nav and footer as a page holds them (client/src/config/editor/editorComponents.ts). */
export const SITE_NAV = '4b8e6d13-0f7a-4c52-9e31-a6d85c2f7b04'
export const SITE_FOOTER = 'e90c3a7f-6b24-4d18-8a5e-1f3d9b7c0e62'
export const PROGRESS_BAR = '23fdca2f-47d1-4fb4-8b0e-42baa9ea65ab'

/** Makes a page frame holding these blocks the site's default in every page the server answers, as when
 * an admin chose it (T-300). */
export const useDefaultFrame = (page: Page, blocks: Json[]) =>
	page.route('**/*', async (route) => {
		if (route.request().resourceType() !== 'document') return route.fallback()
		const answer = await route.fetch()
		const frame = { pageId: 900, version: 1, content: { type: 'doc', content: blocks } }
		const text = superjson.stringify(frame).replaceAll('<', '\\u003c')
		const body = (await answer.text()).replace(
			/(<script[^>]*id="sitefreq-default-frame"[^>]*>).*?(<\/script>)/s,
			(_all, start: string, end: string) => start + text + end,
		)
		return route.fulfill({ response: answer, body })
	})

/** A published page's own address, where the browser reads it with its content (T-306), its slug's
 * parts the address's (T-308). */
export const PUBLISHED_PAGE_ADDRESS = '**/page-content/**'

/** The slug a published page's address asks for. */
export const slugAsked = (address: string) =>
	new URL(address).pathname.split('/').slice(2).map(decodeURIComponent).join('/')

/** The answer at a published page's address for a faked `publicPages.getBySlug` reply: its stored
 * `contentJson` put in as the server puts it, as it is (api/src/server/storedJson.ts); none, null,
 * as the server answers it. */
export function publishedPageAnswer(reply: Answer | Refusal) {
	if (reply instanceof Refusal) return { status: 500, body: reply.message }
	if (reply === null) return { status: 200, body: superjson.stringify(null) }
	if (
		typeof reply !== 'object'
		|| reply instanceof Date
		|| Array.isArray(reply)
		|| typeof reply['contentJson'] !== 'string'
	)
		throw new Error(`A faked page needs its contentJson: ${JSON.stringify(reply)}`)
	const { contentJson, ...details } = reply
	const placeholder = '\u0000content\u0000'
	const text = superjson.stringify({ ...details, content: placeholder })
	return {
		contentType: 'application/json',
		body: text.replace(JSON.stringify(placeholder), () => contentJson),
	}
}

/** A stored page with this content, as the API returns it. */
export const storedPage = (slug: string, name: string, content: unknown[]) => ({
	slug,
	name,
	published: true,
	contentJson: JSON.stringify({ type: 'doc', content }),
})

/**
 * Holds the page's clock still from here, so keys count as pressed one straight after another however
 * slow the machine: ProseMirror undoes typing as one only within half a second, and scrolls to a
 * cursor only within 50 ms of its key. Timers still run.
 */
export const holdClock = (page: Page) => page.clock.setFixedTime(Date.now())

/**
 * Wait for the editor to put its own cursor in, just after it's drawn (rememberCursor.ts): it would
 * replace what's selected before.
 */
export async function editorReady(page: Page) {
	await page.waitForFunction(
		() =>
			document.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')?.editor
				?.isInitialized,
	)
}

/** Type at the end of the page in the editor, once it's ready and has the keys (it takes them a frame
 * later). */
export async function typeAtEnd(page: Page, text: string) {
	await editorReady(page)
	await page.evaluate(() =>
		document
			.querySelector<TiptapEditorHTMLElement>('.tiptap.page-document')!
			.editor!.commands.focus('end'),
	)
	await expect(page.locator('.tiptap.page-document').first()).toBeFocused()
	await page.keyboard.type(text)
}

/** The colour drawn at one point of the page, as red, green and blue: elementFromPoint never finds a ::before or ::after, so this reads the pixel. */
export async function pixelAt(page: Page, x: number, y: number): Promise<[number, number, number]> {
	const shot = await page.screenshot({ clip: { x, y, width: 1, height: 1 }, scale: 'css' })
	return page.evaluate(async (png) => {
		const img = new Image()
		img.src = `data:image/png;base64,${png}`
		await img.decode()
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = 1
		const drawn = canvas.getContext('2d')!
		drawn.drawImage(img, 0, 0)
		const [r, g, b] = drawn.getImageData(0, 0, 1, 1).data
		return [r!, g!, b!] as [number, number, number]
	}, shot.toString('base64'))
}
