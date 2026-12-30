import TiptapTest from '#/components/editor/TiptapTest.vue'
import LayoutCard from '#/components/layout/LayoutCard.vue'
import LayoutCenter from '#/components/layout/LayoutCenter.vue'
import LayoutColumns from '#/components/layout/LayoutColumns.vue'
import LayoutCover from '#/components/layout/LayoutCover.vue'
import LayoutSplit from '#/components/layout/LayoutSplit.vue'
import LayoutStack from '#/components/layout/LayoutStack.vue'
import SiteFooterBlock from '#/components/SiteFooterBlock.vue'
import SiteNavBlock from '#/components/SiteNavBlock.vue'
import SfProgressBar from '#/components/ui/SfProgressBar.vue'
import FramePage from '#/pageFrames/FramePage.vue'
import { FRAME_PAGE_ID } from '@sitefreq/shared/pageFrames'
import { type Component } from 'vue'

/** A page component: a block page builders can add to a page in the editor. */
interface ComponentData {
	/**
	 * Its name in saved pages: a UUID, written as RFC 9562 does (lowercase), so it never clashes
	 * with TipTap's own block names or another component's; startup checks it. Make one with
	 * `crypto.randomUUID()`, and never change it.
	 */
	uuid: `${string}-${string}-${string}-${string}-${string}`
	/** Its tag in a page's HTML, with a hyphen (`site-card`). */
	alias: string
	/**
	 * The Vue component that draws it, from its `.vue` file; its slot is where the block's content goes. Its
	 * props that are plain data are its settings, as the build reads them from their types: text, numbers, true or
	 * false, choices, and lists and groups of them (docs/sites.md, "Its page components").
	 */
	component: Component
	/**
	 * What the block holds, as a TipTap content expression: 'block*' (text typed straight in goes
	 * into a paragraph) or 'inline*'. '' for a block nothing goes in, such as a nav: it has no slot, and
	 * in the editor a press only selects it.
	 */
	content: string
	/** Edited as one piece, with nothing inside it to edit (TipTap's atom). Without it, false. */
	atom?: boolean
	/** Whether its content can be typed into in the editor. Without it, true. */
	contenteditable?: boolean
	/** The element its content sits in. Without it, a `div`. */
	contentAs?: 'div' | 'span' | 'p'
}

// The platform's page components; startup adds the site's (pageComponents.ts). One taken out leaves
// the pages holding it unopenable, so its block has to stay readable.
const editorComponents = {
	TiptapTest: {
		uuid: 'a47e28a5-fd9d-40e9-bd74-819301247e9d',
		alias: 'tiptap-test',
		component: TiptapTest,
		content: 'block*',
	},
	LayoutStack: {
		uuid: '535f350e-b2d6-4675-a371-cb582fee557c',
		alias: 'layout-stack',
		component: LayoutStack,
		content: 'block*',
	},
	LayoutColumns: {
		uuid: '13c6b633-ee82-4bc9-951d-fc52b933eec9',
		alias: 'layout-columns',
		component: LayoutColumns,
		content: 'block*',
	},
	LayoutSplit: {
		uuid: 'e34ddbe8-aa1b-49e3-8760-22b754f1866d',
		alias: 'layout-split',
		component: LayoutSplit,
		content: 'block*',
	},
	LayoutCenter: {
		uuid: '9e832dd1-e9b7-4a81-a233-3ceeeb6f0bdd',
		alias: 'layout-center',
		component: LayoutCenter,
		content: 'block*',
	},
	LayoutCard: {
		uuid: '1e4d245a-16ac-4e60-96e9-1cf4ff6e2b93',
		alias: 'layout-card',
		component: LayoutCard,
		content: 'block*',
	},
	LayoutCover: {
		uuid: '7f0b8f26-3f14-4d3e-9a2b-c1d5e8f47b90',
		alias: 'layout-cover',
		component: LayoutCover,
		content: 'block*',
	},
	SiteNav: {
		uuid: '4b8e6d13-0f7a-4c52-9e31-a6d85c2f7b04',
		alias: 'site-nav',
		component: SiteNavBlock,
		content: '',
	},
	SiteFooter: {
		uuid: 'e90c3a7f-6b24-4d18-8a5e-1f3d9b7c0e62',
		alias: 'site-footer',
		component: SiteFooterBlock,
		content: 'block*',
	},
	// The bar the app shows an upload with, for a page's target or places left (T-305).
	ProgressBar: {
		uuid: '23fdca2f-47d1-4fb4-8b0e-42baa9ea65ab',
		alias: 'progress-bar',
		component: SfProgressBar,
		content: '',
	},
	// Holding one makes a page a page frame (T-300).
	FramePage: {
		uuid: FRAME_PAGE_ID,
		alias: 'frame-page',
		component: FramePage,
		content: '',
	},
} satisfies Record<string, ComponentData>

export { editorComponents, type ComponentData }
