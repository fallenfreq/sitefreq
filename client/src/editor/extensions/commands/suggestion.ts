import { holdsBlocks } from '#/editor/ownParts'
import { getBlockName, getHeadingName, getNodeAlias } from '#/utils/editor/nodeRegistry'
import { type Editor } from '@tiptap/core'
import { TextSelection, type Transaction } from '@tiptap/pm/state'
import { type SuggestionOptions } from '@tiptap/suggestion'
import { menuOf, type MenuItem } from './menu'

// Writing goes on after a block nothing goes in, in a paragraph: with it or the next block selected,
// what's typed would take its place.
const cursorAfter = (tr: Transaction) => {
	const { $to } = tr.selection
	// Put in the middle of a line, or before it: the cursor is in the words after it already.
	if ($to.parent.isTextblock) return true
	const line = $to.parent.type.contentMatch.defaultType?.create()
	if (!$to.nodeAfter?.isTextblock && line) tr.insert($to.pos, line)
	tr.setSelection(TextSelection.create(tr.doc, $to.pos + 1))
	return true
}

// The menu names each block as the breadcrumbs do (getNodeAlias); bold, italic and a link, which
// aren't blocks, go by what they do. The page components are the editor's own (componentBlocks.ts).
const componentItems = (editor: Editor): MenuItem[] =>
	editor.storage.componentBlocks.components.map((value) => ({
		title: getBlockName(editor, value.uuid),
		command: ({ editor, range }) => {
			if (!holdsBlocks(value)) {
				editor
					.chain()
					.focus()
					.deleteRange(range)
					.insertContent({ type: value.uuid })
					.command(({ tr }) => cursorAfter(tr))
					.run()
			} else if (value.content.startsWith('inline')) {
				editor.chain().focus().deleteRange(range).setNode(value.uuid).run()
			} else {
				editor.chain().focus().deleteRange(range).wrapIn(value.uuid).run()
			}
		},
	}))

const promptForYoutubeURL = (callback: (url: string) => void) => {
	const url = prompt(`Enter the ${getNodeAlias('youtube')} address:`)
	if (url) callback(url)
}

const promptForTableSpec = (callback: (rows: number, cols: number) => void) => {
	const rows = prompt('Enter number of rows:')
	if (!rows) return
	const cols = prompt('Enter number of columns:')
	if (cols) callback(Number(rows), Number(cols))
}

const promptForLinkURL = (callback: (url: string) => void) => {
	const url = prompt('Enter the link address:')
	if (url) callback(url)
}

const suggestionOptions: Omit<SuggestionOptions<MenuItem>, 'editor'> = {
	items: ({ query, editor }): MenuItem[] => {
		const generateHeadingItems = (): MenuItem[] => {
			const items: MenuItem[] = []
			for (let i = 1; i <= 3; i++) {
				items.push({
					title: getHeadingName(i),
					command: ({ editor, range }) =>
						editor
							.chain()
							.focus()
							.deleteRange(range)
							.setNode('heading', { level: i })
							.run(),
				})
			}
			return items
		}

		const items: MenuItem[] = [
			{
				title: getNodeAlias('paragraph'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).setNode('paragraph').run(),
			},
			...generateHeadingItems(),
			{
				title: getNodeAlias('table'),
				command: ({ editor, range }) => {
					promptForTableSpec((rows, cols) => {
						editor
							.chain()
							.focus()
							.deleteRange(range)
							.insertTable({ rows, cols, withHeaderRow: true })
							.run()
					})
				},
			},
			{
				title: getNodeAlias('youtube'),
				command: ({ editor, range }) => {
					promptForYoutubeURL((url) => {
						editor
							.chain()
							.focus()
							.deleteRange(range)
							.setYoutubeVideo({
								src: url,
							})
							.run()
					})
				},
			},
			{
				title: getNodeAlias('image'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).askForPicture().run(),
			},
			{
				title: getNodeAlias('bulletList'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).toggleBulletList().run(),
			},
			{
				title: getNodeAlias('orderedList'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
			},
			{
				title: getNodeAlias('taskList'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).toggleTaskList().run(),
			},
			{
				title: getNodeAlias('blockquote'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
			},
			{
				title: getNodeAlias('horizontalRule'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
			},
			{
				title: 'Link',
				command: ({ editor, range }) => {
					promptForLinkURL((url) => {
						editor
							.chain()
							.focus()
							.deleteRange(range)
							.extendMarkRange('link')
							.setLink({ href: url })
							.run()
					})
				},
			},
			{
				title: getNodeAlias('codeBlock'),
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).setNode('codeBlock').run(),
			},
			...componentItems(editor),
			{
				title: 'Bold',
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).setMark('bold').run(),
			},
			{
				title: 'Italic',
				command: ({ editor, range }) =>
					editor.chain().focus().deleteRange(range).setMark('italic').run(),
			},
		]

		return items
			.filter((item) => item.title.toLowerCase().startsWith(query.toLowerCase()))
			.slice(0, 7)
	},
	...menuOf('Commands'),
}

export default suggestionOptions
