import { createRouter, type Router, type RouteRecordRaw } from 'vue-router'
import { hasRole, signedIn, signIn, whenSignInKnown } from '../services/session'
import { notify } from '../services/toast'
import { createNumberedWebHistory } from './numberedWebHistory'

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

/** The app's one router, made at startup from the platform's and the site's routes (routes.ts). */
export function createSiteRouter(routes: readonly RouteRecordRaw[]): Router {
	const router = createRouter({
		history: createNumberedWebHistory(import.meta.env.BASE_URL),
		routes,
	})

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
