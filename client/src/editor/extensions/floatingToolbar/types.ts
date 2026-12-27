import type { NodePosition } from '#/utils/editor/editorUtils'
import type { Node } from '@tiptap/pm/model'
import type { Editor } from '@tiptap/vue-3'
import type { Component } from 'vue'

export type { NodePosition }

export interface ToolbarItemContext {
	activeNode: Node
	activeDepth: number
	nodePos: NodePosition | null
}

export interface ToolbarItem {
	id: string
	show: (editor: Editor, context: ToolbarItemContext) => boolean
	component: Component
}

export interface FloatingToolbarOptions {
	items: ToolbarItem[]
}
