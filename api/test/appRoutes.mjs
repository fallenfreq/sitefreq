// The app's routes as a site's build writes them (T-303): the platform's, and a site's own, for
// the tests whose calls read what an address is (`appAddresses` in their context).
import { NOT_FOUND_PATH } from '@sitefreq/shared/appRoutes'
import { publicPagePaths } from '../dist/routes/publicPageReads.js'
import { appAddresses } from '../dist/server/appAddresses.js'

const platform = (path, more = {}) => ({ path, owner: 'platform', ...more })
const site = (path, more = {}) => ({ path, owner: 'site', ...more })

export const appRoutes = [
	platform('/'),
	platform('/docs/:path(.*)*'),
	platform('/glossary'),
	platform('/admin', { children: [platform('pages')] }),
	platform('/c/:collectionSlug'),
	platform('/editor'),
	platform('/editor/:slug+'),
	platform(publicPagePaths.page),
	platform(NOT_FOUND_PATH),
	site('/contact'),
	site('/blog/:page?'),
	site('/shop', { end: false }),
	site('/Notes', { sensitive: true }),
	site('/demo/map'),
]

/** The platform's first parts, as the app's build writes them: each of its routes' but a made
 * page's and the not-found route's. These routes start with a plain word, so their first segment is
 * the part. */
export const platformParts = appRoutes
	.filter(
		({ owner, path }) =>
			owner === 'platform' && path !== publicPagePaths.page && path !== NOT_FOUND_PATH,
	)
	.map(({ path }) => path.split('/')[1])

/** What a test's context gives its calls. */
export const testAddresses = appAddresses({ platformParts, routes: appRoutes })
export const readTestAddresses = async () => testAddresses
