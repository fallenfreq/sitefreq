import ToolbarButton from '#/components/editor/toolbar/ToolbarButton.vue'
import type { Editor } from '@tiptap/vue-3'
import type { Component, VNodeChild } from 'vue'
import { defineComponent, h } from 'vue'
import type { ToolbarItem, ToolbarItemContext } from './types'

// An item that draws what it likes; a button is one of the kinds below.
export function toolbarItem(
	id: string,
	show: (editor: Editor, context: ToolbarItemContext) => boolean,
	render: (editor: Editor, context: ToolbarItemContext) => VNodeChild,
): ToolbarItem {
	return {
		id,
		show,
		component: defineComponent({
			props: ['editor', 'context'],
			setup(props: { editor: Editor; context: ToolbarItemContext }) {
				return () => render(props.editor, props.context)
			},
		}),
	}
}

interface ButtonItemBase {
	id: string
	show: (editor: Editor, context: ToolbarItemContext) => boolean
	active?: (editor: Editor, context: ToolbarItemContext) => boolean
	disabled?: (editor: Editor, context: ToolbarItemContext) => boolean
	action: (editor: Editor, context: ToolbarItemContext) => void
	// Shows on hover; a button without text is named by it too.
	tooltip: string
}

/** An icon button: the name of its Material Symbol, or of the one it shows now. */
type IconButtonItem = ButtonItemBase & {
	icon: string | ((editor: Editor, context: ToolbarItemContext) => string)
	label?: never
}

/** A button with text, which is its name. */
type TextButtonItem = ButtonItemBase & {
	label: string
	icon?: never
}

type ButtonItemOptions = IconButtonItem | TextButtonItem

interface CustomItemOptions {
	props?: Record<string, unknown>
	tooltip: string
}

// The component draws its own button, so the tooltip goes to it as its `tooltip` prop.
export function toolbarCustomItem(
	id: string,
	show: (editor: Editor, context: ToolbarItemContext) => boolean,
	component: Component,
	options: CustomItemOptions,
): ToolbarItem {
	return toolbarItem(id, show, (editor, context) =>
		h(component, { editor, context, tooltip: options.tooltip, ...options.props }),
	)
}

export function toolbarButtonItem(options: ButtonItemOptions): ToolbarItem {
	return toolbarItem(options.id, options.show, (editor, context) => {
		const props = {
			tooltip: options.tooltip,
			// A button that can be on (Bold, a heading) is a toggle; one that can't (Undo) isn't.
			pressed: options.active?.(editor, context),
			disabled: options.disabled?.(editor, context) ?? false,
			onClick: () => options.action(editor, context),
		}
		if (options.icon === undefined) return h(ToolbarButton, { ...props, label: options.label })
		const { icon } = options
		return h(ToolbarButton, {
			...props,
			icon: typeof icon === 'string' ? icon : icon(editor, context),
		})
	})
}
