// The elements' list (`pnpm elements:blocks`, scripts/elementsHoldingBlocks.mjs): whether each element
// with a theme look may hold blocks, which says where a theme may arrange and size a box's own
// content (T-185's "Values", 3). An element the editor's blocks hold their content in takes the
// editor's answer, as the page check asks it (`holdsBlocks`), as the editor is stricter than HTML;
// any other, HTML's content model, from html-validate's element data. The test checks the
// committed file is what this makes.
import { RULE_ELEMENTS } from '@sitefreq/design-system/elements'
import html5 from 'html-validate/elements/html5'
import { format, resolveConfig } from 'prettier'
import { holdsBlocks } from '../src/editor/readPage.ts'
import { schema } from './editorPage.mjs'

export const LIST_FILE = new URL('../../shared/elementsHoldingBlocks.ts', import.meta.url)

// The element a block's HTML holds its content in (the hole, 0), in ProseMirror's description of
// HTML: `['table', {}, ['tbody', 0]]` holds it in the tbody.
function holeIn(part) {
	if (!Array.isArray(part)) throw new Error("A block's HTML is written as DOM, not as a list")
	const [tag, ...inside] = part
	if (inside.includes(0)) return tag
	for (const child of inside) {
		const found = Array.isArray(child) ? holeIn(child) : undefined
		if (found) return found
	}
	return undefined
}

// The element a block's answer is for: where it holds its content, or a leaf's own element (a
// divider's `hr`), which holds nothing.
const holderOf = (part) => holeIn(part) ?? part[0]

// Each element the editor's blocks hold their content in, with the block types holding it there and
// whether any of them holds blocks. A block written as more than one element (a heading's levels)
// is written once for each element it reads (`parseDOM`'s fixed settings).
export function editorAnswers() {
	const answers = new Map()
	for (const type of Object.values(schema.nodes)) {
		const { toDOM, parseDOM = [] } = type.spec
		if (!toDOM) continue
		const forms = [null, ...parseDOM.flatMap(({ attrs }) => (attrs ? [attrs] : []))]
		for (const attrs of forms) {
			const holder = holderOf(toDOM(type.create(attrs)))
			const known = answers.get(holder) ?? { holds: false, types: new Set() }
			known.holds ||= holdsBlocks(type)
			known.types.add(type.name)
			answers.set(holder, known)
		}
	}
	return answers
}

// HTML's answer: no blocks only when it allows nothing (void, or an empty list) or only phrasing
// content; anything else (flow, headings, particular children, transparent, no data) may hold
// them, the safe reading.
export function htmlAnswer(element) {
	const data = html5[element]
	if (data === undefined) return { holds: true, why: 'no data in HTML' }
	if (data.void) return { holds: false, why: 'void in HTML' }
	const content = data.permittedContent
	if (Array.isArray(content) && content.every((entry) => entry === '@phrasing'))
		return { holds: false, why: content.length ? 'phrasing only in HTML' : 'nothing in HTML' }
	const why = data.transparent
		? 'transparent in HTML'
		: !Array.isArray(content)
			? 'no fixed content in HTML'
			: content.includes('@flow')
				? 'flow in HTML'
				: content.includes('@heading')
					? 'headings in HTML'
					: 'particular children in HTML'
	return { holds: true, why }
}

/** Each element a theme's rule may name, its answer and where it comes from, in the list's order. */
export function elementAnswers() {
	const editor = editorAnswers()
	return RULE_ELEMENTS.map((element) => {
		const fromEditor = editor.get(element)
		return fromEditor
			? {
					element,
					holds: fromEditor.holds,
					why: `the editor's ${[...fromEditor.types].sort().join(', ')}`,
				}
			: { element, ...htmlAnswer(element) }
	})
}

/** The list's file, formatted as the repo formats it. */
export async function makeList() {
	const lines = elementAnswers().map(
		({ element, holds, why }) => `${element}: ${holds}, // ${why}`,
	)
	const text = `// Made by \`pnpm elements:blocks\` (client/scripts/elementsHoldingBlocks.mjs): don't edit it.
// Whether each element a theme's rule may name may hold blocks: from the editor's block that holds its
// content there, else HTML's content model. Where it can't, a theme may arrange and size the box's
// own content.
import type { RuleElement } from '@sitefreq/design-system/elements'

export const HOLDS_BLOCKS_BY_ELEMENT = {
${lines.join('\n')}
} satisfies Record<RuleElement, boolean>
`
	const path = LIST_FILE.pathname
	return format(text, { ...(await resolveConfig(path)), filepath: path })
}
