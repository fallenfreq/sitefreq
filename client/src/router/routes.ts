import { publicPagePaths } from '@sitefreq/api/publicPageReads'
import {
	createRouterMatcher,
	type RouteRecordRaw,
	type RouteRecordRedirect,
	type RouteRecordSingleView,
} from 'vue-router'
import HomeView from '../views/HomeView.vue'

/**
 * A site's own page or redirect: a Vue Router route record, with one component (`component`) or a
 * `redirect`.
 */
export type SiteRoute = (RouteRecordSingleView | RouteRecordRedirect) & {
	/** Its address, starting with `/`. */
	path: `/${string}`
	/** None: an old address is a redirect. */
	alias?: never
	/** None: no nested routes. */
	children?: never
}

/** The platform's pages. */
export const platformRoutes: readonly RouteRecordRaw[] = [
	{
		path: publicPagePaths.home,
		name: 'home',
		component: HomeView,
	},
	{
		path: '/docs/:path(.*)*',
		name: 'docs',
		component: () => import('../views/DocsView.vue'),
	},
	{
		path: '/glossary',
		name: 'glossary',
		component: () => import('../views/GlossaryView.vue'),
	},
	{
		path: '/account',
		name: 'account',
		meta: { signIn: true },
		component: () => import('../views/AccountView.vue'),
	},
	{
		// The admin pages, in their frame: signing in as an admin covers each (a child's meta takes
		// its parent's).
		path: '/admin',
		name: 'admin',
		meta: { signIn: true, role: 'admin' },
		component: () => import('../components/admin/AdminFrame.vue'),
		redirect: { name: 'admin-pages' },
		children: [
			{
				path: 'pages',
				name: 'admin-pages',
				component: () => import('../views/admin/AdminPagesView.vue'),
			},
			{
				path: 'pictures',
				name: 'admin-pictures',
				component: () => import('../views/admin/AdminPicturesView.vue'),
			},
			{
				path: 'collections',
				name: 'admin-collections',
				component: () => import('../views/admin/AdminCollectionsView.vue'),
			},
			{
				path: 'themes',
				name: 'admin-themes',
				component: () => import('../views/admin/themes/ThemesView.vue'),
			},
			{
				// The theme editor's pages are to be under /admin/themes/; this is its first.
				path: 'themes/states',
				name: 'admin-theme-states',
				component: () => import('../views/admin/themes/ThemeStatesView.vue'),
			},
		],
	},
	{
		path: publicPagePaths.collection,
		name: 'collection',
		component: () => import('../views/CollectionView.vue'),
	},
	{
		// The demo and the layout test cases, open to anyone, and a new page.
		path: '/editor',
		name: 'editor',
		meta: { editor: true },
		component: () => import('../views/TiptapEditorDemo.vue'),
	},
	{
		// A stored page, for admins. The same view as /editor: moving between the two keeps it.
		path: '/editor/:slug',
		name: 'editor-page',
		meta: { signIn: true, role: 'admin', editor: true },
		component: () => import('../views/TiptapEditorDemo.vue'),
	},
	{
		path: publicPagePaths.page,
		name: 'page-preview',
		component: () => import('../views/PagePreview.vue'),
	},
	{
		path: '/no-access',
		name: 'no-access',
		component: () => import('../views/NoAccess.vue'),
	},
]

// An address's first part, as written (a site's address has no empty parts). Compared without
// capitals, so a site can't cover a platform page by writing it in other capitals.
function firstPart(path: string): string {
	return (path.split('/')[1] ?? '').toLowerCase()
}

// How Vue Router reads a route's address: its placeholders and the pattern it matches.
function matcherOf(route: RouteRecordRaw) {
	const [matcher] = createRouterMatcher([route], {}).getRoutes()
	if (!matcher) throw new Error(`Vue Router made nothing of the route ${route.path}`)
	return matcher
}

// Whether a first part is a fixed word rather than a placeholder.
function isFixed(part: string): boolean {
	return matcherOf({ path: `/${part}`, component: {} }).keys.length === 0
}

/**
 * The platform's routes, then the site's. The platform owns every address under its routes' first
 * parts (and `/` itself), so a site route can't cover a platform page, now or when the platform
 * adds pages under them: Vue Router would let it, silently. Refused, not warned: a warning is
 * easily missed, and the platform links to its own pages.
 */
export function joinRoutes(siteRoutes: readonly SiteRoute[] = []): RouteRecordRaw[] {
	// Every platform route, nested ones included, with its full address, as Vue Router reads them.
	// They come ranked, not in the order written, so a first part names its top-level route.
	const platformByPart = new Map<string, string>()
	const named = new Map<RouteRecordRaw['name'], string>()
	for (const { record, parent } of createRouterMatcher(platformRoutes, {}).getRoutes()) {
		const { path, name } = record
		const part = firstPart(path)
		if (!isFixed(part))
			throw new Error(`The platform's route ${path} must start with a fixed word`)
		if (!parent || !platformByPart.has(part)) platformByPart.set(part, path)
		if (name) named.set(name, `the platform's ${path}`)
	}

	// Routes Vue Router matches with the same pattern: only one would ever be reached. The pattern
	// keeps the address's capitals, so the same address in other capitals isn't caught.
	const sitePatterns = new Map<string, string>()
	for (const route of siteRoutes) {
		const { path, name } = route
		// Vue Router reads //c/news as /c/news, so the first part as written would be wrong.
		if (path.includes('//'))
			throw new Error(
				`The site's route ${path} has an empty part (//): write it with single slashes`,
			)
		const part = firstPart(path)
		if (!isFixed(part))
			throw new Error(
				`The site's route ${path} must start with a fixed word, not a placeholder, so it can't take a platform page's address`,
			)
		const platformPath = platformByPart.get(part)
		if (platformPath)
			throw new Error(
				part === ''
					? `The site's route ${path} is the platform's home page`
					: `The site's route ${path} starts with /${part}, which the platform's ${platformPath} uses`,
			)
		const { re } = matcherOf(route)
		const pattern = `${re.source}/${re.flags}`
		const samePattern = sitePatterns.get(pattern)
		if (samePattern)
			throw new Error(`The site's routes ${samePattern} and ${path} are the same address`)
		sitePatterns.set(pattern, path)
		if (name) {
			const sameName = named.get(name)
			if (sameName)
				throw new Error(
					`The site's route ${path} is named "${String(name)}", as ${sameName} is`,
				)
			named.set(name, `the site's ${path}`)
		}
	}

	return [...platformRoutes, ...siteRoutes]
}
