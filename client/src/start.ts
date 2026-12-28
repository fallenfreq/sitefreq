// The platform's start-up entry, `@sitefreq/client/start`: a site's start in the browser
// (docs/sites.md, "Its settings"). Everything else a site imports is the public entry's (index.ts),
// which starts nothing.
/// <reference path="../env.d.ts" />
// The app's own stylesheet, before any component's, as the public entry (index.ts) brings it too.
import './assets/main.css'

import { createQueryClient } from '#/config/queryClient'
import globalKeyPlugin from '#/plugins/globalKeyPlugin'
import { createNumberedWebHistory } from '#/router/numberedWebHistory'
import { notifyError, notifyNotLoaded } from '#/services/errors'
import { readPageThemes } from '#/services/pageStylesheet'
import { hasRole, whenSignInKnown } from '#/services/session'
import { rebuildStylesheetIfDue } from '#/services/stylesheetRebuild'
import { notify } from '#/services/toast'
import { createSiteApp } from '#/siteApp'
import { useSiteSettings, type SiteSettings } from '#/siteSettings'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { createApp } from 'vue'
import { isNavigationFailure, NavigationFailureType } from 'vue-router'

/**
 * Starts the site in the browser with its settings, and shows it in the page's `#app` once its
 * first page is ready. Its settings are checked first, so a mistake stops it before the app is made.
 * @param site The site's settings.
 */
export function startSite(site: SiteSettings): void {
	const { app, router, pinia, queryClient } = createSiteApp(site, {
		createApp,
		history: createNumberedWebHistory(import.meta.env.BASE_URL),
		// A plain XML one, as a page's content is drawn the same everywhere (contentDocumentKey).
		contentDocument: document.implementation.createDocument(null, null),
		queryClient: createQueryClient(),
	})
	// The site's title on every page, until each page's head comes with it (T-279, Part 3).
	document.title = app.runWithContext(useSiteSettings).title

	// What a component's code didn't catch (its handlers, hooks, watchers, render) says so, as a
	// failed read or write does; the console says where it came from (in a built app, as a link to
	// Vue's list of where errors happen).
	app.config.errorHandler = (error, _instance, info) => {
		console.warn(`Unhandled error during ${info}`)
		notifyError(error)
	}
	// So does a promise of ours that failed with nothing waiting on it (a listener on the map, a
	// timer): one whose error was made in this site's own files, as error trackers tell theirs
	// apart. notifyError logs it, in place of the browser. One from another site's script (Google
	// Maps', a browser extension's) is left to the browser.
	window.addEventListener('unhandledrejection', (event) => {
		const { reason } = event
		if (!(reason instanceof Error && reason.stack?.includes(location.origin))) return
		event.preventDefault()
		notifyError(reason)
	})
	// Code a page needs that couldn't load, as after a deploy, says so with a Refresh button: Vite's
	// documented fix (client/README.md, "New versions").
	window.addEventListener('vite:preloadError', (event) => notifyNotLoaded(event.payload))
	app.use(globalKeyPlugin)
	// The stylesheet has loaded before the app starts, so the first render knows the page's themes.
	readPageThemes()

	// Not waited for: the app shows now and follows sign-in when it's known; pages that need it
	// wait for it themselves (router). An admin's page then rebuilds the stylesheet if this release
	// didn't build it, then keeps the pages drawn ahead of time current with the design it built
	// (drawing/redraw.ts, which visitors never download), and says when its themes have warnings,
	// which the themes page lists.
	void whenSignInKnown().then(async () => {
		if (!hasRole('admin')) return
		const warned = await rebuildStylesheetIfDue(queryClient)
		void import('#/drawing/redraw').then(
			({ keepDrawingsCurrent }) => keepDrawingsCurrent(queryClient),
			(error: unknown) => notifyNotLoaded(error),
		)
		if (!warned) return
		await router.isReady()
		if (router.currentRoute.value.name === 'admin-themes') return
		const close = notify({
			message: "The site's themes have warnings.",
			variant: 'warning',
			duration: 0,
			action: {
				label: 'See them',
				onClick: () => void router.push({ name: 'admin-themes' }),
			},
		})
		// However the admin gets there.
		const stop = router.afterEach((to) => {
			if (to.name !== 'admin-themes') return
			close()
			stop()
		})
	})

	// Fire-and-forget — palette computed refs update reactively when tokens arrive.
	// /styles/sf-system CSS is served from edge cache so the stylesheet itself is instant.
	useThemeTokensStore(pinia).hydrate().catch(console.error)

	// Shown once the first page is ready, its code arrived: until then the site's page says
	// "Loading…" (docs/sites.md, "Its page"). A first page that failed shows too, as the app says
	// why, but not one stopped on its way to sign in: the browser is leaving, and the site's page
	// still says "Loading…". Dark mode follows the browser from the first render. (A page drawn ahead
	// of time, drawn light, will start it once it's taken over instead: T-279, Part 3.)
	const mount = () => {
		useDarkModeStore(pinia).start()
		app.mount('#app')
	}
	void router.isReady().then(mount, (failure: unknown) => {
		if (!isNavigationFailure(failure, NavigationFailureType.aborted)) mount()
	})
}
