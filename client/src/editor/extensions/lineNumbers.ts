import type { Node } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension } from '@tiptap/vue-3'
import { CODE_START } from './codeProblems'

// A number is drawn by the style (CodeBox.vue) from its line's first character, a line's end being an
// empty line's: nothing is put in the code, where the cursor would stop at it (Chrome's stays there), and
// nothing more is selected, copied or saved. An empty last line has no character, so an element stands
// in, after the cursor, which has nowhere further to go.
const numbered = (doc: Node) => {
	let from = CODE_START
	const numbers = doc.textContent.split('\n').map((line, i, { length }) => {
		const at = from
		from += line.length + 1
		const attributes = { class: 'code-line-number', 'data-line': String(i + 1) }
		if (!line && i === length - 1)
			return Decoration.widget(at, () => emptyLine(attributes), {
				key: `line ${i + 1}`,
				side: 1,
				ignoreSelection: true,
			})
		// All of the character: one outside the first 65,536 is two long.
		return Decoration.inline(at, at + ([...line][0]?.length ?? 1), attributes)
	})
	return DecorationSet.create(doc, numbers)
}
const emptyLine = (attributes: Record<string, string>) => {
	const element = document.createElement('span')
	for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
	return element
}

/** Numbers a code box's lines, each beside its line's start, so it stays there when the line wraps. */
export const LineNumbers = Extension.create({
	name: 'lineNumbers',

	addProseMirrorPlugins() {
		const plugin: Plugin<DecorationSet> = new Plugin<DecorationSet>({
			state: {
				init: (_, { doc }) => numbered(doc),
				apply: (tr, numbers) => (tr.docChanged ? numbered(tr.doc) : numbers),
			},
			props: {
				decorations: (state) => plugin.getState(state),
				// Room for the longest number, the last line's.
				attributes: ({ doc }) => ({
					style: `--code-line-digits: ${String(doc.textContent.split('\n').length).length}`,
				}),
			},
		})
		return [plugin]
	},
})
