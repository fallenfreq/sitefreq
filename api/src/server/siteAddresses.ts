// The site's own address and its public pages' (T-279), for the server's answers: a page's head and
// the sitemap.
import { createMemoryHistory, createRouter } from 'vue-router'
import type { PublicPageAddresses } from '../routes/publicPageHead.js'
import { publicPagePaths } from '../routes/publicPageReads.js'

/** The site's own address (`https://example.com`): the first of `APP_ORIGINS`. */
export const siteOrigin = (appOrigins: readonly string[], request: Request): string =>
	appOrigins[0] ?? new URL(request.url).origin

// The public pages' addresses (publicPagePaths), which Vue Router writes as the app's router does.
// What an address is, the server reads with all the app's routes (appAddresses.ts).
const publicPageRouter = createRouter({
	history: createMemoryHistory(),
	routes: Object.entries(publicPagePaths).map(([name, path]) => ({ name, path, component: {} })),
})

/** The public pages' addresses as Vue Router writes them. */
export const publicPageAddresses: PublicPageAddresses = {
	page: (slug) => publicPageRouter.resolve({ name: 'page', params: { slug } }).path,
	collection: (collectionSlug) =>
		publicPageRouter.resolve({ name: 'collection', params: { collectionSlug } }).path,
}
