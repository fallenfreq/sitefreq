// A TipTap page drawn for reading, with no editor view: Vue's elements, built from the same
// extensions as the editor, so it's drawn as the editor draws it, and a browser treats it as any
// page (its selection, copying and translation are the browser's own).
//
// - Each block and mark is drawn by ProseMirror's serializer (`DOMSerializer`) from the schema's
//   HTML (`toDOM`), with a look of its own added (`nodeLook`, `markLook`), and HTML of its own for
//   a block the editor draws otherwise (`html`, by the block's name).
// - Code blocks are coloured by the plugins' decorations, as in the editor.
// - Textblocks end with ProseMirror's own line break where their last line needs it.
// - The DOM is then turned into Vue's elements, and a block drawn by Vue (a component) is drawn
//   by its hook (`vnodes`, by the block's name), given what's in it.
//
//     const renderer = createPageRenderer({ extensions, document, nodeLook, html, vnodes })
//     renderer.render(json) // Vue's elements; throws InvalidContent for content the schema refuses
//     renderer.destroy()
import { Editor, type Extensions } from '@tiptap/core'
import type { Mark, Node as PMNode } from '@tiptap/pm/model'
import type { DecorationAttrs } from '@tiptap/pm/view'
import type { VNode, VNodeArrayChildren } from 'vue'
import { codeColours } from './codeColours'
import { createSerializer, type BlockHTML } from './serializer'
import { attributesOf, toVNodes } from './vnodes'

export { decorationAttributes } from './decorationAttributes'
export { applyLook } from './look'
export type { BlockHTML } from './serializer'
export { asProps } from './vnodes'

/** A block a hook draws as Vue. */
export interface DrawnBlock {
	node: PMNode
	/** The attributes of the element drawn for it: its HTML's and its look's. */
	attributes: Readonly<Record<string, string>>
	/** What's in it, drawn. */
	content: VNodeArrayChildren
}

export interface PageRendererOptions {
	/** The editor's extensions, which give the schema, each block's HTML and the plugins. */
	extensions: Extensions
	/** What a block's element wears beside its HTML (classes added, a style appended, anything else set). */
	nodeLook?: (node: PMNode) => DecorationAttrs | null
	/** What a mark's element wears beside its HTML. */
	markLook?: (mark: Mark) => DecorationAttrs | null
	/** HTML of its own for a block, by its name, in place of its `toDOM`. */
	html?: Readonly<Record<string, BlockHTML>>
	/** A block drawn as Vue, by its name. */
	vnodes?: Readonly<Record<string, (block: DrawnBlock) => VNode>>
	/**
	 * The document the DOM is built in: always given, as where a page is drawn ahead of time there's
	 * no page's own. A plain XML one (`document.implementation.createDocument(null, null)`) draws
	 * the same everywhere: ProseMirror writes `style` through the style engine, which a browser's
	 * HTML elements write back each in its own way, and an XML element has none.
	 */
	document: Document
}

/** Content the schema refuses, as the editor would refuse it: there's no page to draw. */
export class InvalidContent extends Error {
	override name = 'InvalidContent'
}

export interface PageRenderer {
	/** The page's blocks, from its saved JSON (ProseMirror's); `InvalidContent` if it isn't a page. */
	render(content: unknown): VNodeArrayChildren
	destroy(): void
}

export function createPageRenderer(options: PageRendererOptions): PageRenderer {
	const { extensions, document, nodeLook, markLook, html, vnodes = {} } = options
	// An editor with no view (TipTap's `element: null`): the schema, and the plugins that colour code.
	// Started from JSON, as content written as HTML would be parsed in the page's own document, which
	// isn't there where a page is drawn ahead of time.
	const editor = new Editor({
		element: null,
		extensions,
		editable: false,
		injectCSS: false,
		content: { type: 'doc', content: [{ type: 'paragraph' }] },
	})
	const { schema } = editor
	const { plugins } = editor.extensionManager
	const noted = new Set(Object.keys(vnodes))
	for (const name of noted)
		if (!schema.nodes[name]) throw new Error(`There's no ${name} block to draw`)
	const serialize = createSerializer(schema, { document, nodeLook, markLook, html, noted })

	// The page's document, read and checked as the editor reads JSON (TipTap's
	// `createNodeFromContent`): its blocks and their settings' values. Only JSON: a string would be
	// read as HTML.
	const read = (content: unknown): PMNode => {
		if (typeof content !== 'object' || content === null || Array.isArray(content))
			throw new InvalidContent('A page is a document, written as JSON')
		let doc: PMNode
		try {
			doc = schema.nodeFromJSON(content)
			doc.check()
		} catch (cause) {
			throw new InvalidContent("The page's content isn't what its blocks take", { cause })
		}
		if (doc.type !== schema.topNodeType)
			throw new InvalidContent(
				`A page is a ${schema.topNodeType.name}, not a ${doc.type.name}`,
			)
		return doc
	}

	return {
		render(content) {
			const doc = read(content)
			const drawn = serialize(doc, codeColours(doc, plugins))
			const drawAs = (element: Element): VNode | undefined => {
				const block = drawn.noted.get(element)
				const draw = block && vnodes[block.node.type.name]
				if (!block || !draw) return undefined
				const { node, contentBox } = block
				const inside = contentBox ? toVNodes(contentBox.childNodes, drawAs) : []
				return draw({ node, attributes: attributesOf(element), content: inside })
			}
			return toVNodes(drawn.fragment.childNodes, drawAs)
		},
		destroy: () => editor.destroy(),
	}
}
