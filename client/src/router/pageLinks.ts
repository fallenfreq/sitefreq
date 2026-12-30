// Links to a made page and to its editor: their routes take a page's slug as its parts
// (publicPagePaths.page), as from a whole slug Vue Router would write its `/` as `%2F`.
import { slugParts } from '@sitefreq/shared/slug'
import type { RouteLocationNamedRaw } from 'vue-router'

/** A made page at its own address (`/about/team`), as the server writes it too. */
export { pageLink } from '@sitefreq/api/publicPageReads'

/** A made page in the editor (`/editor/about/team`). */
export const editorPageLink = (slug: string): RouteLocationNamedRaw => ({
	name: 'editor-page',
	params: { slug: slugParts(slug) },
})
