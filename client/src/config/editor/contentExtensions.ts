import { type ComponentData } from '#/config/editor/editorComponents'
import { enumAttr } from '#/editor/enumAttr'
import { AllowAttributesExtension } from '#/editor/extensions/allowAttributesExtension'
import { BlockCommands } from '#/editor/extensions/blockCommands/blockCommands'
import { textblockTypeInputRule } from '#/editor/extensions/blockCommands/textblockTypeInputRule'
import { ComponentBlocks } from '#/editor/extensions/componentBlocks'
import { CopyAndPaste } from '#/editor/extensions/copyAndPaste'
import { CustomTaskItem } from '#/editor/extensions/customTaskItem'
import Div from '#/editor/extensions/divExtension'
import { Icon } from '#/editor/extensions/iconExtension'
import { OwnLook } from '#/editor/extensions/ownLook'
import Span from '#/editor/extensions/spanExtension'
import { TextStyleMark } from '#/editor/extensions/textStyleMark'
import { applyLook } from '#/editor/pageRenderer/index'
import { HEADING_CLASS } from '@sitefreq/design-system/headings'
import type { DataValues } from '@sitefreq/shared/dataInText'
import { Blockquote } from '@tiptap/extension-blockquote'
import { Bold } from '@tiptap/extension-bold'
import { Code } from '@tiptap/extension-code'
import Heading, { type Level } from '@tiptap/extension-heading'
import { HorizontalRule } from '@tiptap/extension-horizontal-rule'
import Image from '@tiptap/extension-image'
import { Italic } from '@tiptap/extension-italic'
import { Link } from '@tiptap/extension-link'
import { BulletList, ListItem, OrderedList, TaskList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Strike } from '@tiptap/extension-strike'
import { createColGroup, Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import { Underline } from '@tiptap/extension-underline'
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model'
import type { NodeView } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import type { Extensions } from '@tiptap/vue-3'
import { CodeBlockExtension } from './codeBlockExtension'
import { YoutubeExtension } from './youtubeExtension'

interface ContentExtensionOptions {
	// The app's one list (pageComponents.ts): a block each.
	components: readonly ComponentData[]
	/** The site's saved data, which a block's settings may name. */
	values?: () => DataValues
	tableNodeSelection?: boolean
}

// The theme's look for its element (p.sf, strong.sf): every block and mark whose element has one
// wears it (not boxes, text styles, components or videos), drawn, never saved (docs/design-system/essentials/page-format.md, "Blocks").
const themeLook = { ownLook: () => ({ class: 'sf' }) }

export const SfHeading = Heading.extend({
	addOptions() {
		return { HTMLAttributes: {}, levels: [1, 2, 3] as Level[] }
	},
	addAttributes() {
		return {
			level: {
				rendered: false,
				...enumAttr(this.options.levels[0], this.options.levels),
			},
		}
	},
	// Its level's `sf-heading-*`, unless it has one of its own: a heading's prominence can differ
	// from its level (docs/design-system/essentials/text.md, "Headings").
	ownLook(node) {
		const own = String(node.attrs['class'] ?? '').split(/\s+/)
		if (own.some((name) => HEADING_CLASS.test(name))) return { class: 'sf' }
		return { class: `sf sf-heading-${node.attrs['level']}` }
	},
	// TipTap's typing shortcuts (`## `), made with our rule: the block keeps its own settings.
	addInputRules() {
		return this.options.levels.map((level) =>
			textblockTypeInputRule({
				find: new RegExp(`^(#{${Math.min(...this.options.levels)},${level}})\\s$`),
				type: this.type,
				getAttributes: { level },
			}),
		)
	},
}).configure({ levels: [1, 2, 3] })

// A table's column list, from its cells' widths as TipTap draws one (`createColGroup`): the widths
// are the cells', so the list isn't written.
const drawnColumns = (document: Document, node: PMNode, cellMinWidth: number) => {
	const { colgroup } = createColGroup(node, cellMinWidth)
	return colgroup ? DOMSerializer.renderSpec(document, colgroup).dom : null
}

// A table as the page writes it, drawn with its column list, and its rows' box wearing the theme's
// look (tbody.sf), as the table's is: in the editor (`DrawnTable`) and on a published page.
const drawnTable = (document: Document, node: PMNode, cellMinWidth: number) => {
	const { dom, contentDOM } = DOMSerializer.renderSpec(document, node.type.spec.toDOM!(node))
	if (!contentDOM) throw new Error('The table is no longer written holding its rows')
	applyLook(contentDOM, { class: 'sf' })
	const columns = drawnColumns(document, node, cellMinWidth)
	if (columns) dom.insertBefore(columns, contentDOM)
	return { dom, contentDOM, columns }
}

// The narrowest a table's column is drawn: TipTap's, given to the table here and to its drawing on
// a published page.
const CELL_MIN_WIDTH = Table.options.cellMinWidth

/** A table on a published page, drawn as the editor draws it. */
export const publishedTable = (node: PMNode, document: Document) =>
	drawnTable(document, node, CELL_MIN_WIDTH)

/** The to-do item, its options read by a published page's drawing too. */
export const SfTaskItem = CustomTaskItem.configure({ nested: true })

// A table drawn again with each change of its columns. TipTap's own view (`TableView`) draws it
// inside a box of the editor's own (the table wasn't the block, and didn't fill its column), and
// sets the table's width over its own style.
class DrawnTable implements NodeView {
	dom: HTMLElement
	contentDOM: HTMLElement
	private node: PMNode
	private readonly cellMinWidth: number
	private columns: HTMLElement | null
	private drawn: string

	constructor(node: PMNode, cellMinWidth: number) {
		const { dom, contentDOM, columns } = drawnTable(document, node, cellMinWidth)
		this.dom = dom
		this.contentDOM = contentDOM
		this.columns = columns
		this.node = node
		this.cellMinWidth = cellMinWidth
		this.drawn = this.columnsWritten()
	}

	// Its own settings changed: drawn again, as written.
	update(node: PMNode) {
		if (!node.sameMarkup(this.node)) return false
		this.node = node
		this.drawColumns()
		return true
	}

	private columnsWritten() {
		return JSON.stringify(createColGroup(this.node, this.cellMinWidth).colgroup ?? null)
	}

	private drawColumns() {
		const drawn = this.columnsWritten()
		if (drawn === this.drawn) return
		this.drawn = drawn
		this.columns?.remove()
		this.columns = drawnColumns(document, this.node, this.cellMinWidth)
		if (this.columns) this.dom.insertBefore(this.columns, this.contentDOM)
	}
}

export function getContentExtensions({
	components,
	values = () => ({}),
	tableNodeSelection = false,
}: ContentExtensionOptions): Extensions {
	return [
		StarterKit.configure({
			blockquote: false,
			bold: false,
			bulletList: false,
			code: false,
			codeBlock: false,
			// The same line as for a table's rows and columns, drawn by its class (tiptap-editing.css).
			dropcursor: { color: false, width: 0, class: 'drop-line sf-border-accent_ink' },
			heading: false,
			horizontalRule: false,
			italic: false,
			link: false,
			listItem: false,
			orderedList: false,
			paragraph: false,
			strike: false,
			underline: false,
		}),
		Paragraph.extend(themeLook),
		HorizontalRule.extend(themeLook),
		// Before Blockquote, as in StarterKit: Bold's `Mod-B` is Ctrl+Shift+B too, and the later of the
		// two gets the keys first.
		Bold.extend(themeLook),
		// A quote sits on a card surface; the theme draws the quote stripe (blockquote.sf).
		Blockquote.extend({
			ownLook: () => ({ class: 'sf sf-depth-1' }),
			// Its keys are its own even where no quote can be made (a list item), or Bold would get them.
			addKeyboardShortcuts() {
				return {
					...this.parent?.(),
					'Mod-Shift-b': () => {
						this.editor.commands.toggleBlockquote()
						return true
					},
				}
			},
		}),
		BulletList.extend(themeLook),
		OrderedList.extend(themeLook),
		ListItem.extend(themeLook),
		TaskList.extend(themeLook),
		SfHeading,
		Image.extend(themeLook),
		Italic.extend(themeLook),
		Strike.extend(themeLook),
		Underline.extend(themeLook),
		// Code is left as written by a translation.
		Code.extend({ ownLook: () => ({ class: 'sf', translate: 'no' }) }),
		Link.extend(themeLook).configure({ openOnClick: 'whenNotEditable' }),
		// A pasted table's tbody and colgroup (TipTap writes both) are claimed: TipTap's content check
		// refuses unclaimed elements. Column widths come from the cells. A head or foot written in the
		// code view holds rows like any other.
		Table.extend({
			parseHTML() {
				return [
					...(this.parent?.() ?? []),
					{ tag: 'tbody', skip: true },
					{ tag: 'thead', skip: true },
					{ tag: 'tfoot', skip: true },
					{ tag: 'colgroup', ignore: true },
				]
			},
			// Written with its own style and its rows. TipTap gives a table without a style a width
			// from its columns, which a paste would save as the table's own, and a column list, a
			// second copy of its cells' widths that the page doesn't read: both are drawn instead.
			renderHTML({ node, HTMLAttributes }) {
				const spec = this.parent?.({ node, HTMLAttributes })
				if (!Array.isArray(spec) || spec[0] !== 'table')
					throw new Error("TipTap's table is no longer written as a table")
				return ['table', { ...spec[1], style: HTMLAttributes['style'] }, ['tbody', 0]]
			},
			ownLook(node) {
				if (node.attrs['style']) return { class: 'sf' }
				const { tableWidth, tableMinWidth } = createColGroup(
					node,
					this.options.cellMinWidth,
				)
				if (tableWidth) return { class: 'sf', style: `width: ${tableWidth}` }
				return tableMinWidth
					? { class: 'sf', style: `min-width: ${tableMinWidth}` }
					: { class: 'sf' }
			},
		}).configure({
			allowTableNodeSelection: tableNodeSelection,
			cellMinWidth: CELL_MIN_WIDTH,
			View: DrawnTable,
		}),
		TableCell.extend(themeLook),
		TableHeader.extend(themeLook),
		TableRow.extend(themeLook),
		Span,
		Icon,
		TextStyleMark,
		Div,
		ComponentBlocks.configure({ components, values }),
		AllowAttributesExtension.configure({ componentTypes: components.map(({ uuid }) => uuid) }),
		OwnLook,
		SfTaskItem,
		CodeBlockExtension,
		YoutubeExtension,
		CopyAndPaste,
		// Replaces TipTap's block commands of the same names.
		BlockCommands,
	]
}
