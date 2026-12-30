// The platform's start-up entry, `@sitefreq/client/start`: a site's start in the browser
// (docs/sites.md, "Its settings"). Everything else a site imports is the public entry's (index.ts),
// which starts nothing.
/// <reference path="../env.d.ts" />
// The app's own stylesheet, before any component's, as the public entry (index.ts) brings it too.
import './assets/main.css'

import { createQueryClient } from '#/config/queryClient'
import { takeDefaultFrameInPage } from '#/pageFrames/defaultFrame'
import globalKeyPlugin from '#/plugins/globalKeyPlugin'
import { createNumberedWebHistory } from '#/router/numberedWebHistory'
import { logProblem, notifyError, notifyNotLoaded, reportProblem } from '#/services/errors'
import { readPageThemes } from '#/services/pageStylesheet'
import { hasRole, holdSignInUntil, whenSignInKnown } from '#/services/session'
import { rebuildStylesheetIfDue } from '#/services/stylesheetRebuild'
import { notify } from '#/services/toast'
import { createSiteApp } from '#/siteApp'
import { siteDataInPage, startingSiteData, takeSiteData } from '#/siteData/siteData'
import type { SiteSettings } from '#/siteSettings'
import { useDarkModeStore } from '#/stores/darkModeStore'
import { usePageThemesStore } from '#/stores/pageThemesStore'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { takeOverDrawnPage } from '#/takeOver/drawnPage'
import { hydrateFreshData } from '#/takeOver/freshData'
import { trpc } from '#/trpc'
import { APP_LOADING_ID, FIRST_LOAD_ROUND_KEPT_AS } from '@sitefreq/shared/firstLoad'
import { SITE_ORIGIN_META_NAME } from '@sitefreq/shared/pageDocument'
import { createHead } from '@unhead/vue/client'
import { createApp, createSSRApp, shallowReactive } from 'vue'
import { isNavigationFailure, NavigationFailureType } from 'vue-router'

/**
 * Starts the site in the browser with its settings, and shows it in the page's `#app` once its
 * first page is ready. Its settings are checked first, so a mistake stops it before the app is made.
 * @param site The site's settings.
 */
export function startSite(site: SiteSettings): void {
	// A page the server drew ahead of time is taken over, as Vue hydrates a server's drawing, with
	// the data and themes it was drawn from: nothing is drawn again (T-279).
	const drawnPage = takeOverDrawnPage(document.getElementById('app'))
	const queryClient = createQueryClient()
	if (drawnPage) hydrateFreshData(queryClient, drawnPage.queries)
	takeDefaultFrameInPage(queryClient)
	// As the server wrote it in the page, or asked for while the first page gets ready. The app is made
	// without waiting for it, so a mistake in the site's settings still stops its start.
	const written = siteDataInPage()
	const siteData = shallowReactive(written ?? startingSiteData())
	const siteDataKnown = written
		? Promise.resolve()
		: trpc.publicSiteData.get.query().then(
				(read) => takeSiteData(siteData, read),
				(error: unknown) => logProblem(error, "The site's saved data couldn't be read"),
			)
	const { app, router, pinia } = createSiteApp(site, {
		createApp: drawnPage ? createSSRApp : createApp,
		history: createNumberedWebHistory(import.meta.env.BASE_URL),
		// A plain XML one, as a page's content is drawn the same everywhere (contentDocumentKey).
		contentDocument: document.implementation.createDocument(null, null),
		queryClient,
		head: createHead(),
		// The one the server wrote in the page; Vite's own dev server writes none.
		siteOrigin:
			document.querySelector<HTMLMetaElement>(`meta[name="${SITE_ORIGIN_META_NAME}"]`)
				?.content ?? location.origin,
		siteData,
	})

	// What a component's code didn't catch (its handlers, hooks, watchers, render) says so, as a
	// failed read or write does; the console says where it came from (in a built app, as a link to
	// Vue's list of where errors happen).
	app.config.errorHandler = (error, _instance, info) =>
		notifyError(error, `Unhandled error during ${info}`)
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
	// An error of ours nothing caught outside Vue (the editor's own listeners, a timer) is in the
	// console already, as the browser logs it, and is reported (docs/errors.md, "Reports of browser
	// problems"); not shown, as before.
	window.addEventListener('error', ({ error }: ErrorEvent) => {
		if (error instanceof Error && error.stack?.includes(location.origin))
			reportProblem(error, 'Uncaught error')
	})
	// Code a page needs that couldn't load, as after a deploy, says so with a Refresh button: Vite's
	// documented fix (client/README.md, "New versions"). Before the app is shown, while the site's
	// page says "Loading…", the platform's script in the page reloads it or says it couldn't load
	// (docs/sites.md, "Its page"), and the app isn't shown.
	let notLoadedBeforeShown = false
	window.addEventListener('vite:preloadError', (event) => {
		if (document.getElementById(APP_LOADING_ID)) notLoadedBeforeShown = true
		else notifyNotLoaded(event.payload)
	})
	app.use(globalKeyPlugin)
	// The first render knows the page's themes: those a drawing was drawn with, else the
	// stylesheet's, which has loaded before the app starts.
	if (drawnPage) {
		const { on, light, dark } = drawnPage.themes
		usePageThemesStore(pinia).drawn = { on, light, dark, isPreview: false }
	} else readPageThemes()
	// The first render of a drawing is signed out, as it was drawn.
	const mounted = Promise.withResolvers<undefined>()
	if (drawnPage) holdSignInUntil(mounted.promise)

	// Not waited for: the app shows now and follows sign-in when it's known; pages that need it
	// wait for it themselves (router). An admin's page then rebuilds the stylesheet if this release
	// didn't build it, then keeps the pages drawn ahead of time current with the design it built
	// (drawing/redraw.ts, which visitors never download), and says when its themes have errors, or
	// else warnings, which the themes page lists.
	void whenSignInKnown().then(async () => {
		if (!hasRole('admin')) return
		const found = await rebuildStylesheetIfDue(queryClient)
		void import('#/drawing/redraw').then(
			({ keepDrawingsCurrent }) => keepDrawingsCurrent(queryClient),
			(error: unknown) => notifyNotLoaded(error),
		)
		if (!found) return
		await router.isReady()
		if (router.currentRoute.value.name === 'admin-themes') return
		const close = notify({
			message: `The site's themes have ${found === 'error' ? 'errors' : 'warnings'}.`,
			variant: found === 'error' ? 'danger' : 'warning',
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
	useThemeTokensStore(pinia)
		.hydrate()
		.catch((error: unknown) => logProblem(error, "The site's theme tokens couldn't be read"))

	// Shown once the first page is ready, its code arrived: until then the site's page says
	// "Loading…" (docs/sites.md, "Its page"), or shows its drawing. A first page that failed shows
	// too, as the app says why, but not one stopped on its way to sign in: the browser is leaving,
	// and the site's page still says "Loading…". Dark mode follows the browser from the first render;
	// a drawing, drawn light, follows it once it's taken over.
	const mount = () => {
		if (notLoadedBeforeShown) return
		if (!drawnPage) useDarkModeStore(pinia).start()
		app.mount('#app')
		if (drawnPage) useDarkModeStore(pinia).start()
		mounted.resolve(undefined)
		// Any reloads it took to get here are over (docs/sites.md, "Its page").
		try {
			sessionStorage.removeItem(FIRST_LOAD_ROUND_KEPT_AS)
		} catch {
			// Storage refused: the page kept nothing.
		}
	}
	void Promise.all([router.isReady(), siteDataKnown]).then(mount, async (failure: unknown) => {
		if (isNavigationFailure(failure, NavigationFailureType.aborted)) return
		await siteDataKnown
		mount()
	})
}
