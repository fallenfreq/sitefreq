import { DOMSerializer, type Mark as PMMark, type Node as PMNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import {
	Decoration,
	DecorationSet,
	type DecorationAttrs,
	type MarkViewConstructor,
} from '@tiptap/pm/view'
import {
	Extension,
	getExtensionField,
	Mark,
	Node,
	type Extensions,
	type MarkConfig,
	type NodeConfig,
	type ParentConfig,
} from '@tiptap/vue-3'

// On @tiptap/core, where TipTap declares its types: added through @tiptap/vue-3, which passes them
// on, they're lost when TypeScript reads a package that adds to them on core after this file.
declare module '@tiptap/core' {
	interface NodeConfig<Options, Storage> {
		/**
		 * What the block has on the page beside its settings, as a component's template draws its
		 * own: classes, a style, or what a screen reader is told of it (`aria-hidden`). Drawn only
		 * (`OwnLook`), never one of its settings, so copying, the code view and the saved page
		 * leave it out.
		 */
		ownLook?: (
			this: {
				name: string
				options: Options
				storage: Storage
				parent: ParentConfig<NodeConfig<Options, Storage>>['ownLook']
			},
			node: PMNode,
		) => DecorationAttrs | null
	}

	interface MarkConfig<Options, Storage> {
		/** The classes the mark wears on the page, drawn only, as a block's `ownLook`. */
		ownLook?: (
			this: {
				name: string
				options: Options
				storage: Storage
				parent: ParentConfig<MarkConfig<Options, Storage>>['ownLook']
			},
			mark: PMMark,
		) => DecorationAttrs | null
	}
}

// Each kind of block's `ownLook`, by its name.
const looksOf = (extensions: Extensions) => {
	const looks = new Map<string, (node: PMNode) => DecorationAttrs | null>()
	for (const extension of extensions) {
		if (!(extension instanceof Node)) continue
		const { name, options, storage } = extension
		const look = getExtensionField<NodeConfig<unknown, unknown>['ownLook']>(
			extension,
			'ownLook',
			{ name, options, storage },
		)
		if (look) looks.set(name, look)
	}
	return looks
}

/**
 * What a block always has on the page that the page doesn't save: its kind's own look, or the
 * classes its component drew on its box at that position (in the editor,
 * `componentClassesIn(view)`, for the page the view shows, once drawn). Never what the editor
 * draws only while you work, nor a style, which a rule would read as the author's.
 */
export const blockWears = (
	extensions: Extensions,
	componentClassesAt: (pos: number) => readonly string[] | undefined,
) => {
	const looks = looksOf(extensions)
	return (node: PMNode, pos: number): Worn => {
		const look = looks.get(node.type.name)?.(node)
		if (!look) return { classes: componentClassesAt(pos) ?? [], attributes: {} }
		const { class: classes, style: _, ...attributes } = look
		return { classes: classes?.split(/\s+/).filter(Boolean) ?? [], attributes }
	}
}

/** What a block always has on the page that the page doesn't save. */
export interface Worn {
	classes: readonly string[]
	/** Its other attributes (`aria-hidden`). */
	attributes: DecorationAttrs
}

// Each kind of mark's `ownLook`, by its name.
const markLooksOf = (extensions: Extensions) => {
	const looks = new Map<string, (mark: PMMark) => DecorationAttrs | null>()
	for (const extension of extensions) {
		if (!(extension instanceof Mark)) continue
		const { name, options, storage } = extension
		const look = getExtensionField<MarkConfig<unknown, unknown>['ownLook']>(
			extension,
			'ownLook',
			{ name, options, storage },
		)
		if (look) looks.set(name, look)
	}
	return looks
}

// A mark drawn as the page writes it (its `toDOM`) wearing its own look, as a block's decoration
// adds it: classes added, a style appended, anything else set.
const drawnWith =
	(look: (mark: PMMark) => DecorationAttrs | null): MarkViewConstructor =>
	(mark, _view, inline) => {
		const toDOM = mark.type.spec.toDOM
		if (!toDOM) throw new Error(`The ${mark.type.name} mark has no markup of its own`)
		const { dom, contentDOM } = DOMSerializer.renderSpec(document, toDOM(mark, inline))
		if (!(dom instanceof HTMLElement))
			throw new Error(`The ${mark.type.name} mark isn't an element`)
		for (const [name, value] of Object.entries(look(mark) ?? {})) {
			if (value === undefined) continue
			if (name === 'class') dom.classList.add(...value.split(/\s+/).filter(Boolean))
			else if (name === 'style') dom.style.cssText += `;${value}`
			else dom.setAttribute(name, value)
		}
		return { dom, contentDOM: contentDOM ?? null }
	}

// Draws each block's `ownLook`, again whenever the page changes, and each mark's, through a mark
// view (TipTap's way to draw a mark with markup of its own).
export const OwnLook = Extension.create({
	name: 'ownLook',

	addProseMirrorPlugins() {
		const { extensions } = this.editor.extensionManager
		const looks = looksOf(extensions)
		const markViews = Object.fromEntries(
			[...markLooksOf(extensions)].map(([name, look]) => [name, drawnWith(look)]),
		)
		const draw = (doc: PMNode) => {
			const decorations: Decoration[] = []
			doc.descendants((node, pos) => {
				const attrs = looks.get(node.type.name)?.(node)
				if (attrs) decorations.push(Decoration.node(pos, pos + node.nodeSize, attrs))
			})
			return DecorationSet.create(doc, decorations)
		}
		return [
			new Plugin<DecorationSet>({
				state: {
					init: (_, { doc }) => draw(doc),
					apply: (tr, drawn) => (tr.docChanged ? draw(tr.doc) : drawn),
				},
				props: {
					decorations(state) {
						return this.getState(state)
					},
					markViews,
				},
			}),
		]
	},
})
