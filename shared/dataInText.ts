// The site's saved data in a page's words (T-316): `{{company.phone}}` in a sentence or a link's address
// stands for that value. A page is saved with it as it's written. The editor, a page's drawing and the
// server all find it and its value by these. In code, inline or a block, it's plain text.

// An entry's name, then the names in it that lead to the value.
const PATH = String.raw`[A-Za-z][A-Za-z0-9_]*(?:\.[^\s.{}]+)*`
const written = () => new RegExp(String.raw`\{\{(${PATH})\}\}`, 'g')
// Written with spaces, as other tools take it.
const spaced = () => new RegExp(String.raw`\{\{(?:\s+(${PATH})\s*|(${PATH})\s+)\}\}`, 'g')

/** One place in a text that stands for a value. */
export interface DataInText {
	/** Where it is in the text, its braces included. */
	from: number
	to: number
	/** What it names: `company.phone`. */
	path: string
}

/** The entries' values, by name. */
export type DataValues = Readonly<Record<string, unknown>>

/** How a path is written in a page. */
export const asWritten = (path: string) => `{{${path}}}`

const placesIn = (text: string, form: RegExp): DataInText[] =>
	Array.from(text.matchAll(form), ({ index, 0: { length }, 1: path, 2: orPath }) => ({
		from: index,
		to: index + length,
		path: path ?? orPath ?? '',
	}))

/** Every place in a text that stands for a value. */
export const dataInText = (text: string) => placesIn(text, written())

/** Those written with spaces inside the braces, which stand for nothing. */
export const spacedDataInText = (text: string) => placesIn(text, spaced())

const isGroup = (value: unknown): value is DataValues =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

/** The text or number at a path, as text; undefined where there's none, or an empty text, which would show
 * nothing. A path doesn't go into a list, as a list's order changes. */
export function textAt(values: DataValues, path: string): string | undefined {
	let at: unknown = values
	for (const name of path.split('.')) {
		if (!isGroup(at)) return undefined
		// Read even where there's none, so what shows it is told when one comes (Vue's reactive objects
		// notice a read, not `hasOwn`).
		const next = at[name]
		if (!Object.hasOwn(at, name)) return undefined
		at = next
	}
	return typeof at === 'number' || (typeof at === 'string' && at !== '') ? String(at) : undefined
}

/** Every path that leads to a text or a number, in the data's order. */
export function textPaths(values: DataValues): string[] {
	const under = (group: DataValues, before: string): string[] =>
		Object.entries(group).flatMap(([name, value]) => {
			const path = before + name
			if (isGroup(value)) return under(value, `${path}.`)
			// A name the written form can't hold (a space, a dot) can't be reached.
			const [found] = dataInText(asWritten(path))
			return found?.path === path && textAt(values, path) !== undefined ? [path] : []
		})
	return under(values, '')
}

// A page's saved JSON, as much of it as is read here.
interface Part {
	type?: unknown
	text?: unknown
	attrs?: unknown
	marks?: unknown
	content?: unknown
}
const isPart = (value: unknown): value is Part => isGroup(value)
const isCode = ({ type }: Part) => type === 'codeBlock' || type === 'code'
const isInCode = ({ marks }: Part) =>
	Array.isArray(marks) && marks.some((mark) => isPart(mark) && isCode(mark))
const addressOf = (mark: unknown) =>
	isPart(mark) && mark.type === 'link' && isGroup(mark.attrs) ? mark.attrs['href'] : undefined

// Goes through a page's saved content, giving each text and each link's address that may stand for data,
// so not those in code, for what goes in its place. An empty text is taken out, as a page can't hold one, and
// an address of null takes the link off its words.
function rewritePage(
	content: unknown,
	rewrite: { text: (text: string) => string; address: (address: string) => string | null },
): unknown {
	const mark = (given: unknown): unknown[] => {
		const address = addressOf(given)
		if (typeof address !== 'string' || !isPart(given) || !isGroup(given.attrs)) return [given]
		const href = rewrite.address(address)
		return href === null ? [] : [{ ...given, attrs: { ...given.attrs, href } }]
	}
	const part = (given: unknown): unknown[] => {
		if (!isPart(given) || isCode(given)) return [given]
		const out: Part = { ...given }
		if (Array.isArray(given.marks)) out.marks = given.marks.flatMap(mark)
		if (Array.isArray(given.content)) out.content = given.content.flatMap(part)
		if (typeof given.text === 'string' && !isInCode(given)) {
			out.text = rewrite.text(given.text)
			if (out.text === '') return []
		}
		return [out]
	}
	return part(content)[0]
}

/** Every path a page uses, each once, from its saved content. */
export function pathsInPage(content: unknown): string[] {
	const paths = new Set<string>()
	const note = (text: string) => {
		for (const { path } of dataInText(text)) paths.add(path)
		return text
	}
	rewritePage(content, { text: note, address: note })
	return [...paths]
}

// The text with each value in its place, given what goes where there's none.
function filled(text: string, values: DataValues, none: () => string): string {
	let out = ''
	let from = 0
	for (const place of dataInText(text)) {
		out += text.slice(from, place.from) + (textAt(values, place.path) ?? none())
		from = place.to
	}
	return out + text.slice(from)
}

/**
 * A page's saved content with the data's values in it, as if they'd been typed. A missing value leaves
 * nothing in a sentence, and a link with one in its address, or whose address is then refused, is only
 * its words.
 */
export const fillPage = (
	content: unknown,
	values: DataValues,
	isAllowedAddress: (address: string) => boolean,
): unknown =>
	rewritePage(content, {
		text: (text) => filled(text, values, () => ''),
		address: (address) => {
			let isMissing = false
			const href = filled(address, values, () => {
				isMissing = true
				return ''
			})
			// One with no data in it is as the page has it.
			return href === address || (!isMissing && isAllowedAddress(href)) ? href : null
		},
	})
