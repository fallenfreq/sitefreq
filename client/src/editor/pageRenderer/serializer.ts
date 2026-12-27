import {
	DOMSerializer,
	type DOMOutputSpec,
	type Mark,
	type Node as PMNode,
	type Schema,
} from '@tiptap/pm/model'
import type { DecorationAttrs } from '@tiptap/pm/view'
import type { Colour } from './codeColours'
import { applyLook } from './look'
import { addTrailingBreaks, endsWithBreak } from './trailingBreaks'

/** A block's HTML, by its type's name, in place of its `toDOM`. */
export type BlockHTML = (node: PMNode, document: Document) => DOMOutputSpec

/** A block drawn by a hook of its own later, noted by the element drawn for it. */
export interface NotedBlock {
	node: PMNode
	/** Where its content was drawn, if it holds any. */
	contentBox: Element | undefined
}

export interface SerializeOptions {
	document: Document
	/** What a block's element wears beside its HTML, as a node decoration adds it. */
	nodeLook?: ((node: PMNode) => DecorationAttrs | null) | undefined
	/** What a mark's element wears beside its HTML. */
	markLook?: ((mark: Mark) => DecorationAttrs | null) | undefined
	html?: Readonly<Record<string, BlockHTML>> | undefined
	/** The types of the blocks to note, by name. */
	noted?: ReadonlySet<string> | undefined
}

// A code block's text in its content box, each stretch in an element wearing its colours, as
// ProseMirror draws an inline decoration (a span; two on one stretch share it).
const drawColoured = (
	document: Document,
	box: Element,
	text: string,
	colours: readonly Colour[],
) => {
	const edges = [...new Set([0, text.length, ...colours.flatMap(({ from, to }) => [from, to])])]
	edges.sort((a, b) => a - b)
	for (let i = 0; i < edges.length - 1; i++) {
		const from = edges[i] ?? 0
		const to = edges[i + 1] ?? from
		const stretch = document.createTextNode(text.slice(from, to))
		const over = colours.filter((colour) => colour.from <= from && colour.to >= to)
		// `appendChild`, not `append`: a site whose browser check loads Workers' types has their
		// `Element`, whose `append` takes only text (T-259).
		if (!over.length) {
			box.appendChild(stretch)
			continue
		}
		const span = document.createElement('span')
		for (const { attributes } of over) applyLook(span, attributes)
		span.appendChild(stretch)
		box.appendChild(span)
	}
}

/** The blocks of one page drawn, and those noted for a hook. */
export interface Serialized {
	fragment: DocumentFragment | HTMLElement
	noted: ReadonlyMap<Element, NotedBlock>
}

// What one page's drawing gathers as it goes.
interface Drawing {
	colours: ReadonlyMap<PMNode, readonly Colour[]>
	noted: Map<Element, NotedBlock>
	breaks: Element[]
}

/**
 * Draws a page's blocks as DOM with ProseMirror's serializer, from the schema's own HTML (`toDOM`),
 * each element wearing its look, and notes the blocks for a hook of their own. Made once; each page
 * is drawn with its code blocks' colours.
 */
export function createSerializer(
	schema: Schema,
	options: SerializeOptions,
): (doc: PMNode, colours: ReadonlyMap<PMNode, readonly Colour[]>) => Serialized {
	const { document, nodeLook, markLook, html = {}, noted: toNote } = options
	for (const name of Object.keys(html))
		if (!schema.nodes[name]) throw new Error(`There's no ${name} block to draw`)
	let current: Drawing | undefined
	const drawing = () => {
		if (!current) throw new Error('A block is drawn only as part of a page')
		return current
	}

	const nodes = DOMSerializer.nodesFromSchema(schema)
	const marks = DOMSerializer.marksFromSchema(schema)
	for (const [name, own] of Object.entries(nodes)) {
		if (name === 'text') continue
		const given = html[name]
		const toDOM = given ? (node: PMNode) => given(node, document) : own
		nodes[name] = (node) => {
			const { colours, noted, breaks } = drawing()
			const { dom, contentDOM } = DOMSerializer.renderSpec(document, toDOM(node))
			applyLook(dom, nodeLook?.(node))
			const coloured = colours.get(node)
			if (coloured && contentDOM)
				drawColoured(document, contentDOM, node.textContent, coloured)
			if (node.isTextblock && contentDOM && endsWithBreak(node)) breaks.push(contentDOM)
			if (toNote?.has(name)) noted.set(dom, { node, contentBox: contentDOM })
			// Drawn already, so the serializer doesn't draw its text again.
			return coloured ? { dom } : contentDOM ? { dom, contentDOM } : { dom }
		}
	}
	for (const [name, own] of Object.entries(marks))
		marks[name] = (mark, inline) => {
			const { dom, contentDOM } = DOMSerializer.renderSpec(document, own(mark, inline))
			applyLook(dom, markLook?.(mark))
			return contentDOM ? { dom, contentDOM } : { dom }
		}
	const serializer = new DOMSerializer(nodes, marks)

	return (doc, colours) => {
		const page: Drawing = { colours, noted: new Map(), breaks: [] }
		current = page
		try {
			const fragment = serializer.serializeFragment(doc.content, { document })
			addTrailingBreaks(document, page.breaks)
			return { fragment, noted: page.noted }
		} finally {
			current = undefined
		}
	}
}
