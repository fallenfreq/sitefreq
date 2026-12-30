// The site's saved data in a page being written (T-316). The page is saved with it as text,
// `{{company.phone}}`; in the editor each is one piece showing its value, as an icon is one. Text becomes a
// piece wherever it comes from (typed, pasted, the code view, a page opened), and a piece in code becomes text
// again, as code shows what's written: pieces.ts.
import { menuOf, type MenuItem } from '#/editor/extensions/commands/menu'
import {
	asWritten,
	dataInText,
	textAt,
	textPaths,
	type DataValues,
} from '@sitefreq/shared/dataInText'
import { PluginKey } from '@tiptap/pm/state'
import Suggestion from '@tiptap/suggestion'
import { mergeAttributes, Node, VueNodeViewRenderer, type Extensions } from '@tiptap/vue-3'
import { keepPieces, pathOf, SAVED_DATA } from './pieces'
import SavedDataPiece from './SavedDataPiece.vue'

// How a copy's HTML says which value a piece is, beside its words, which another program pastes with their
// formatting.
const COPIED_AS = 'data-saved-data'
const pathWritten = (text: string) => dataInText(text)[0]?.path ?? ''

const SavedData = Node.create<{ values: () => DataValues }>({
	name: SAVED_DATA,
	inline: true,
	group: 'inline',
	atom: true,
	// Before Link's (1000), which would make a link of a pasted `company.phone`.
	priority: 1100,
	addOptions: () => ({ values: () => ({}) }),
	addAttributes: () => ({ path: { default: '', rendered: false } }),
	parseHTML: () => [
		{
			// Before a span's rule.
			priority: 60,
			tag: `span[${COPIED_AS}]`,
			getAttrs: (el) => {
				const path = pathWritten(el.getAttribute(COPIED_AS) ?? '')
				return path ? { path } : false
			},
		},
	],
	renderHTML({ node, HTMLAttributes }) {
		const path = pathOf(node)
		const written = asWritten(path)
		return [
			'span',
			mergeAttributes({ [COPIED_AS]: written }, HTMLAttributes),
			textAt(this.options.values(), path) ?? written,
		]
	},
	// A copy's plain text is as it's written: a paste into code, or without formatting, reads only that, and
	// from the value it would no longer be the data.
	renderText: ({ node }) => asWritten(pathOf(node)),
	addNodeView: () => VueNodeViewRenderer(SavedDataPiece),
	addProseMirrorPlugins() {
		const { values } = this.options
		return [
			keepPieces(),
			// `{{` lists what a line can show, as `/` lists blocks.
			Suggestion<MenuItem>({
				editor: this.editor,
				pluginKey: new PluginKey('savedDataList'),
				char: '{{',
				// After anything: `({{`, `tel:{{`.
				allowedPrefixes: null,
				allow: ({ state }) =>
					!state.selection.$from.parent.type.spec.code && !this.editor.isActive('code'),
				items: ({ query }) =>
					textPaths(values())
						.filter((path) => path.toLowerCase().includes(query.toLowerCase()))
						.slice(0, 7)
						.map((path) => ({
							title: path,
							// As text, which takes the marks around it and becomes a piece as any does.
							command: ({ editor, range: { from, to } }) =>
								editor
									.chain()
									.focus()
									.command(({ tr }) => {
										tr.insertText(asWritten(path), from, to)
										return true
									})
									.run(),
						})),
				command: ({ editor, range, props }) => props.command({ editor, range }),
				...menuOf('Data'),
			}),
		]
	},
})

/**
 * A page's extensions, for writing it, with the site's saved data shown in it. A code block may hold a
 * piece here: ProseMirror drops what a block can't hold as a line is made code or joined to it, and this
 * way the piece gets there, to be made text in the same change (keepPieces).
 */
export const withSavedData = (content: Extensions, values: () => DataValues): Extensions => [
	...content.map((extension) =>
		extension instanceof Node && extension.name === 'codeBlock'
			? extension.extend({ content: `(text | ${SAVED_DATA})*` })
			: extension,
	),
	SavedData.configure({ values }),
]
