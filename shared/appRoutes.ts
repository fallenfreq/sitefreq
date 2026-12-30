// The app's routes, the platform's and the site's, as the site's build writes them among its files
// for the server (T-303): the server answers before the app starts, so it matches an address with
// the app's own routes to tell a made page's address from a code page's. Each route as written,
// with only what Vue Router matches by; its component, redirect and the rest are left out. With
// them, the platform's first parts, as the app reads them.

/** The first segments the server answers itself, before the app is asked: a site's route can't
 * start with one, nor a page's slug be one. */
export const SERVER_WORDS = {
	calls: 'trpc',
	signIn: 'auth',
	stylesheet: 'styles',
	maintainerDocs: 'maintainer-docs',
	/** Pictures added from a person's own device (uploads.ts). */
	uploads: 'uploads',
	/** A published page with its content, as a visitor's browser reads it (publishedPage.ts). */
	publishedPage: 'page-content',
	/** Where a browser sends a problem it met, for the site's logs (problemReports.ts). */
	problemReports: 'problem-reports',
} as const

/** The app's route for an address no other route matches, which shows "Page not found.": Vue
 * Router ranks it below every other. */
export const NOT_FOUND_PATH = '/:pathMatch(.*)*'

/** The file the build writes, among the site's built files. */
export const APP_ROUTES_FILE = 'sitefreq-routes.json'

/** What the file holds. */
export interface AppRoutesFileContent {
	/** The first part of each of the platform's addresses (`admin`, `c`; `''` for `/`): the
	 * platform owns every address under one (T-154). */
	platformParts: string[]
	routes: AppRouteRecord[]
}

/** A route as Vue Router matches it, and whose it is. */
export interface AppRouteRecord {
	path: string
	/** The platform's or the site's own (its `routes` setting). */
	owner: 'platform' | 'site'
	sensitive?: boolean
	strict?: boolean
	end?: boolean
	children?: AppRouteRecord[]
}
