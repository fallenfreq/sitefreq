import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router'
import { hasRole, signedIn, signIn, whenSignInKnown } from '../services/session'
import { notify } from '../services/toast'
import HomeView from '../views/HomeView.vue'

declare module 'vue-router' {
	interface RouteMeta {
		// The page needs sign-in.
		signIn?: boolean
		// The page needs this role too: anyone signed in without it goes to No access.
		role?: string
		// The page is the editor, which brings its own bars in place of the site's header and footer.
		editor?: boolean
	}
}

const routes: RouteRecordRaw[] = [
	{
		path: '/',
		name: 'home',
		component: HomeView,
	},
	{
		path: '/contact',
		name: 'contact',
		component: () => import('../views/ContactView.vue'),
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
	// Earlier portfolio addresses go to the collections that hold that work.
	{ path: '/portfolio/branding', redirect: '/c/branding' },
	{ path: '/portfolio/web-design', redirect: '/c/software-development' },
	{
		path: '/account',
		name: 'account',
		meta: { signIn: true },
		component: () => import('../views/AccountView.vue'),
	},
	{
		path: '/admin',
		name: 'admin',
		meta: { signIn: true, role: 'admin' },
		component: () => import('../views/AdminView.vue'),
	},
	{
		path: '/c/:collectionSlug',
		name: 'collection',
		component: () => import('../views/CollectionView.vue'),
	},
	{
		path: '/admin/pages',
		name: 'admin-pages',
		meta: { signIn: true, role: 'admin' },
		component: () => import('../views/admin/AdminPagesView.vue'),
	},
	{
		path: '/admin/collections',
		name: 'admin-collections',
		meta: { signIn: true, role: 'admin' },
		component: () => import('../views/admin/AdminCollectionsView.vue'),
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
		// The demo content built into the app, so it's the same locally and live and reads
		// nothing from the database.
		path: '/demo/editor',
		redirect: { name: 'editor', query: { seed: 'true' } },
	},
	{
		path: '/preview/:slug',
		name: 'page-preview',
		component: () => import('../views/PagePreview.vue'),
	},
	{
		path: '/demo/map',
		name: 'map',
		meta: { signIn: true },
		component: () => import('../views/demo/GoogleMap.vue'),
	},
	{
		path: '/no-access',
		name: 'no-access',
		component: () => import('../views/NoAccess.vue'),
	},
]

/** The app's one router, made at startup. */
export function createSiteRouter(): Router {
	const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes })

	// A page that needs sign-in waits until it's known whether you're signed in. Not signed in: off
	// to sign in, coming back here. Signed in without the page's role: No access. Not known (the
	// server didn't answer): home, saying so. Decided on every visit, not when a page's code first
	// loads (the router keeps that until a reload).
	router.beforeEach(async (to) => {
		if (!to.meta.signIn) return true
		if (!(await whenSignInKnown())) {
			notify({
				message: "Signing in isn't working right now. Please try again later.",
				variant: 'danger',
			})
			return { name: 'home' }
		}
		if (!signedIn.value) {
			signIn(to.fullPath)
			return false
		}
		if (to.meta.role && !hasRole(to.meta.role)) return { name: 'no-access' }
		return true
	})

	return router
}
