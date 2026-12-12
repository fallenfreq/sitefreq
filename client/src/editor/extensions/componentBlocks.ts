import { type ComponentData } from '@/config/editor/editorComponents'
import { createVueNode } from '@/editor/extensions/customComponentNode'
import { Extension } from '@tiptap/vue-3'

interface ComponentBlocksStorage {
	components: readonly ComponentData[]
}

// On @tiptap/core, where TipTap declares its types (multiSelect.ts says why).
declare module '@tiptap/core' {
	interface Storage {
		componentBlocks: ComponentBlocksStorage
	}
}

/** The page components this editor holds, a block each, kept in its storage: what's handed the
 * editor (the slash menu, the toolbar, the node path) reads them there. */
export const ComponentBlocks = Extension.create<ComponentBlocksStorage, ComponentBlocksStorage>({
	name: 'componentBlocks',
	addOptions: () => ({ components: [] }),
	addStorage() {
		return { components: this.options.components }
	},
	addExtensions() {
		return this.options.components.map(createVueNode)
	},
})
