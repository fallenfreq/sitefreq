import { type ComponentData } from '#/config/editor/editorComponents'
import { createVueNode } from '#/editor/extensions/customComponentNode'
import type { DataValues } from '@sitefreq/shared/dataInText'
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

interface ComponentBlocksOptions extends ComponentBlocksStorage {
	/** The site's saved data, which a block's settings may name. */
	values: () => DataValues
}

/** The page components this editor holds, a block each, kept in its storage: what's handed the
 * editor (the slash menu, the toolbar, the node path) reads them there. */
export const ComponentBlocks = Extension.create<ComponentBlocksOptions, ComponentBlocksStorage>({
	name: 'componentBlocks',
	addOptions: () => ({ components: [], values: () => ({}) }),
	addStorage() {
		return { components: this.options.components }
	},
	addExtensions() {
		const { components, values } = this.options
		return components.map((component) => createVueNode(component, values))
	},
})
