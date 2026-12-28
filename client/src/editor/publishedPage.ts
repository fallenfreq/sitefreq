// A published page as the app draws it, for reading (PageContent.vue): the page renderer given the
// editor's extensions, each block's and mark's own look, and what the editor draws of its own.
import { getContentExtensions, publishedTable, SfTaskItem } from '#/config/editor/contentExtensions'
import { type ComponentData } from '#/config/editor/editorComponents'
import { usePageComponents } from '#/config/editor/pageComponents'
import { looksOf, markLooksOf } from '#/editor/extensions/ownLook'
import {
	asProps,
	createPageRenderer,
	InvalidContent,
	type DrawnBlock,
} from '#/editor/pageRenderer/index'
import { resolveExtensions } from '@tiptap/core'
import { Table } from '@tiptap/extension-table'
import {
	h,
	inject,
	onBeforeUnmount,
	type InjectionKey,
	type VNode,
	type VNodeArrayChildren,
} from 'vue'

// A to-do item as TipTap's item draws it in the editor (@tiptap/extension-list, TaskItem's node
// view): its tick box, named for a screen reader by the item's `a11y.checkboxLabel` or else
// TipTap's default name, that name again as visually hidden text (TipTap's `visuallyHiddenStyle`),
// then its content. The tick box and its label wear the theme's look (customTaskItem.ts). A click
// doesn't tick it: the page isn't changed by reading it.
const VISUALLY_HIDDEN =
	'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0'
const toDoItem = ({ node, attributes, content }: DrawnBlock): VNode => {
	// The kind its HTML is written with, which the editor's drawing leaves out.
	const { 'data-type': _, ...drawn } = attributes
	const checked = node.attrs['checked'] === true
	const name =
		SfTaskItem.options.a11y?.checkboxLabel?.(node, checked)
		|| `Task item checkbox for ${node.textContent || 'empty task item'}`
	return h('li', asProps(drawn), [
		h('label', { class: 'sf' }, [
			h('input', {
				type: 'checkbox',
				class: 'sf',
				checked,
				'aria-label': name,
				onClick: (event: Event) => event.preventDefault(),
			}),
			h('span', { style: VISUALLY_HIDDEN }, name),
		]),
		h('div', content),
	])
}

// A component block as its node view draws it (customComponentNode.ts): its component given the
// block's settings, its box wearing TipTap's marker and the classes the block is drawn with (its
// own and its look), and its content in TipTap's content box.
const componentBlock =
	({ component, contentAs = 'div' }: ComponentData) =>
	({ node, attributes, content }: DrawnBlock): VNode =>
		h(
			component,
			{ ...node.attrs, 'data-node-view-wrapper': '', class: attributes['class'] },
			{
				default: () =>
					h(
						contentAs,
						{ style: { whiteSpace: 'pre-wrap' }, 'data-node-view-content': '' },
						content,
					),
			},
		)

/** The document a page's content is built in, which the app is given where it's made (siteApp.ts):
 * a plain XML one, so it's drawn the same in a browser and where it's drawn ahead of time
 * (pageRenderer's `document`). */
export const contentDocumentKey: InjectionKey<Document> = Symbol('contentDocument')

/** Told when a page's content can't be drawn, where the app is made to be told (siteApp.ts): the
 * page itself says it can't be shown. */
export const contentRefusedKey: InjectionKey<(refusal: InvalidContent) => void> =
	Symbol('contentRefused')

/**
 * Draws a published page's saved content as the editor draws it, with the site's components, or
 * nothing for content the editor wouldn't open. Made and closed with the component using it.
 */
export function usePublishedPage(): (contentJson: string) => VNodeArrayChildren | null {
	const document = inject(contentDocumentKey)
	if (!document)
		throw new Error("The app was made without the document a page's content is built in")
	const refused = inject(contentRefusedKey, null)
	const components = usePageComponents()
	const extensions = getContentExtensions({ components })
	const resolved = resolveExtensions(extensions)
	const looks = looksOf(resolved)
	const markLooks = markLooksOf(resolved)
	const renderer = createPageRenderer({
		extensions,
		document,
		nodeLook: (node) => looks.get(node.type.name)?.(node) ?? null,
		markLook: (mark) => markLooks.get(mark.type.name)?.(mark) ?? null,
		html: { [Table.name]: publishedTable },
		vnodes: {
			[SfTaskItem.name]: toDoItem,
			...Object.fromEntries(components.map((data) => [data.uuid, componentBlock(data)])),
		},
	})
	onBeforeUnmount(() => renderer.destroy())
	return (contentJson) => {
		let content: unknown
		try {
			content = JSON.parse(contentJson)
		} catch (cause) {
			refused?.(new InvalidContent("The page's content isn't JSON", { cause }))
			return null
		}
		try {
			return renderer.render(content)
		} catch (error) {
			if (!(error instanceof InvalidContent)) throw error
			refused?.(error)
			return null
		}
	}
}
