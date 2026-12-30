import SfButton from '#/components/ui/SfButton.vue'
import type { Editor } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Extension, VueRenderer } from '@tiptap/vue-3'
import { h } from 'vue'

// A component block that holds blocks and has none (its only one was dragged out, or a footer opened
// with nothing in it) has nowhere to type: it shows a button that puts a paragraph in, where a slash
// opens the commands. Drawn beside the page's blocks, never saved. Not a plain box, which can be empty on
// purpose: a badge's dot, a layer over a picture.
const isEmptyComponent = (node: PMNode, editor: Editor) =>
	node.childCount === 0
	&& !node.isLeaf
	&& !node.inlineContent
	&& editor.storage.componentBlocks.components.some(
		({ uuid, contenteditable }) => uuid === node.type.name && contenteditable !== false,
	)

export const EmptyBlocks = Extension.create({
	name: 'emptyBlocks',
	addProseMirrorPlugins() {
		const { editor } = this
		// Kept by what was drawn, as ProseMirror can draw one again before it's done with the last.
		const drawn = new Map<Node, VueRenderer>()
		const button = (getPos: () => number | undefined) => {
			const renderer = new VueRenderer(() => addBlock(editor, getPos), { editor })
			const { element } = renderer
			if (!element) throw new Error("An empty block's button didn't draw")
			drawn.set(element, renderer)
			return element
		}
		return [
			new Plugin({
				props: {
					decorations({ doc }) {
						const buttons: Decoration[] = []
						doc.descendants((node, pos) => {
							if (isEmptyComponent(node, editor))
								buttons.push(
									Decoration.widget(pos + 1, (_view, getPos) => button(getPos), {
										key: 'emptyBlock',
										stopEvent: () => true,
										ignoreSelection: true,
										destroy: (element: Node) => {
											drawn.get(element)?.destroy()
											drawn.delete(element)
										},
									}),
								)
							return !node.isTextblock
						})
						return DecorationSet.create(doc, buttons)
					},
				},
			}),
		]
	},
})

const addBlock = (editor: Editor, getPos: () => number | undefined) =>
	h(
		SfButton,
		{
			size: 'xs',
			loudness: 1,
			contenteditable: 'false',
			// The box around it selects or locks itself at a press.
			onPointerdown: (event: PointerEvent) => event.stopPropagation(),
			onMousedown: (event: MouseEvent) => event.stopPropagation(),
			onClick: (event: MouseEvent) => {
				event.stopPropagation()
				const pos = getPos()
				if (pos === undefined) return
				editor
					.chain()
					.insertContentAt(pos, { type: 'paragraph' })
					.setTextSelection(pos + 1)
					.focus()
					.run()
			},
		},
		() => 'Add a block',
	)
