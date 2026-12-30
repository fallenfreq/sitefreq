// A published page as the app draws it, for reading (PageContent.vue): the page renderer given the
// editor's extensions, each block's and mark's own look, and what the editor draws of its own.
import { giveSettings } from '#/componentSettings/giveSettings'
import { settingsOf } from '#/componentSettings/keptSettings'
import { getContentExtensions, publishedTable, SfTaskItem } from '#/config/editor/contentExtensions'
import { type ComponentData } from '#/config/editor/editorComponents'
import { usePageComponents } from '#/config/editor/pageComponents'
import { looksOf, markLooksOf } from '#/editor/extensions/ownLook'
import { ownPartsMark } from '#/editor/ownParts'
import {
	asProps,
	createPageRenderer,
	InvalidContent,
	type DrawnBlock,
} from '#/editor/pageRenderer/index'
import { useAllSiteData } from '#/siteData/siteData'
import { fillPage, type DataValues } from '@sitefreq/shared/dataInText'
import { resolveExtensions } from '@tiptap/core'
import { isAllowedUri } from '@tiptap/extension-link'
import { Table } from '@tiptap/extension-table'
import {
	createCommentVNode,
	h,
	inject,
	onBeforeUnmount,
	provide,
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
// own and its look), and its content in TipTap's content box. With nothing in it, it's given no slot,
// so it draws as it does with none. One without a setting it needs isn't drawn (giveSettings.ts).
const componentBlock = (
	data: ComponentData,
	values: DataValues,
	refused: SettingsRefused | null,
) => {
	const { alias, component, contentAs = 'div' } = data
	const settings = settingsOf(component)
	return ({ node, attributes, content }: DrawnBlock): VNode => {
		const { props, faults, canDraw } = giveSettings(settings, node.attrs, values)
		if (refused) for (const { message } of faults) refused(alias, message)
		if (!canDraw) return createCommentVNode()
		return h(
			component,
			{
				...props,
				'data-node-view-wrapper': '',
				...ownPartsMark(data),
				class: attributes['class'],
			},
			node.childCount === 0
				? {}
				: {
						default: () =>
							h(
								contentAs,
								{ style: { whiteSpace: 'pre-wrap' }, 'data-node-view-content': '' },
								content,
							),
					},
		)
	}
}

/** The document a page's content is built in, which the app is given where it's made (siteApp.ts):
 * a plain XML one, so it's drawn the same in a browser and where it's drawn ahead of time
 * (pageRenderer's `document`). */
export const contentDocumentKey: InjectionKey<Document> = Symbol('contentDocument')

/** Told when a page's content can't be drawn, where the app is made to be told (siteApp.ts): the
 * page itself says it can't be shown. */
export const contentRefusedKey: InjectionKey<(refusal: InvalidContent) => void> =
	Symbol('contentRefused')

/** Told of each thing wrong with the settings of a component on a page, by its tag, as the page is drawn;
 * where a page is drawn ahead of time, so the admin is told. */
export type SettingsRefused = (tag: string, message: string) => void
export const settingsRefusedKey: InjectionKey<SettingsRefused> = Symbol('settingsRefused')

/** Draws a page's saved content, the site's saved data in its places (T-316), or nothing for content the
 * editor wouldn't open. It follows the data's changes. */
type DrawPage = (
	content: unknown,
	/** Told of content it wouldn't open, in place of `contentRefusedKey`: a page frame's. */
	refused?: (refusal: InvalidContent) => void,
) => VNodeArrayChildren | null

const drawPageKey: InjectionKey<DrawPage> = Symbol('drawPage')

/** How a published page is drawn, made once for the app, in its root (providePublishedPages). */
export function usePublishedPage(): DrawPage {
	const draw = inject(drawPageKey)
	if (!draw) throw new Error("The app's root didn't make what its pages are drawn by")
	return draw
}

/**
 * Makes what draws every page's saved content as the editor draws it, with the site's components, for
 * the app under the component calling it, and closes it with that.
 */
export function providePublishedPages(): DrawPage {
	const document = inject(contentDocumentKey)
	if (!document)
		throw new Error("The app was made without the document a page's content is built in")
	const refused = inject(contentRefusedKey, null)
	const settingsRefused = inject(settingsRefusedKey, null)
	const siteData = useAllSiteData()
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
			...Object.fromEntries(
				components.map((data) => [
					data.uuid,
					componentBlock(data, siteData, settingsRefused),
				]),
			),
		},
	})
	onBeforeUnmount(() => renderer.destroy())
	const draw: DrawPage = (content, onRefused = refused ?? undefined) => {
		try {
			return renderer.render(
				fillPage(content, siteData, (address) => !!isAllowedUri(address)),
			)
		} catch (error) {
			if (!(error instanceof InvalidContent)) throw error
			onRefused?.(error)
			return null
		}
	}
	provide(drawPageKey, draw)
	return draw
}
