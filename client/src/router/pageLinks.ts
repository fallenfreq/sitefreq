// Links to a made page and to its editor: their routes take a page's slug as its parts
// (publicPagePaths.page), as from a whole slug Vue Router would write its `/` as `%2F`.
import { HOME_SLUG, slugOfParts } from '@sitefreq/api/publicPageReads'
import { slugParts } from '@sitefreq/shared/slug'
import type { RouteLocationNamedRaw, RouteLocationResolved } from 'vue-router'

/** A made page at its own address (`/about/team`), as the server writes it too. */
export { pageLink } from '@sitefreq/api/publicPageReads'

/** A made page in the editor (`/editor/about/team`). */
export const editorPageLink = (slug: string): RouteLocationNamedRaw => ({
	name: 'editor-page',
	params: { slug: slugParts(slug) },
})

/** The slug of the made page a route shows: the home page's at `/`; null for any other route. */
export const pageSlugAt = ({
	name,
	params,
}: Pick<RouteLocationResolved, 'name' | 'params'>): string | null => {
	if (name === 'home') return HOME_SLUG
	return name === 'page' ? slugOfParts(params['slug']) : null
}
