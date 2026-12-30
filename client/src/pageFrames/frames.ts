// Page frames (T-300): a page holding `frame-page` is a frame, which other pages are shown in
// (@sitefreq/shared/pageFrames). Here, the two that aren't stored: the platform's own, for a site with
// no default and for the admin pages, and the bare one, a page's place with nothing round it.
import { editorComponents } from '#/config/editor/editorComponents'
import { asWritten } from '@sitefreq/shared/dataInText'
import type { JSONContent } from '@tiptap/core'

const framePage: JSONContent = { type: editorComponents.FramePage.uuid }

/** Only a page's place: while a page's frame isn't known yet, and round a page that's a frame. */
export const bareFrame: JSONContent = { type: 'doc', content: [framePage] }

/** The platform's own frame: the nav with the main menu, the page and the footer, whose line runs edge to edge. */
export const platformFrame: JSONContent = {
	type: 'doc',
	content: [
		{ type: editorComponents.SiteNav.uuid, attrs: { menu: asWritten('mainMenu') } },
		framePage,
		{ type: editorComponents.SiteFooter.uuid, attrs: { class: 'sl-bleed' } },
	],
}
