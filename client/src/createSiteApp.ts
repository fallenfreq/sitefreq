import './assets/main.css'

import { joinPageComponents, pageComponentsKey } from '#/config/editor/pageComponents'
import { queryClient } from '#/config/queryClient'
import globalKeyPlugin from '#/plugins/globalKeyPlugin'
import { createSiteRouter } from '#/router/index'
import { pagePlace } from '#/router/pagePlace'
import { joinRoutes } from '#/router/routes'
import { notifyError, notifyNotLoaded } from '#/services/errors'
import { hasRole, whenSignInKnown } from '#/services/session'
import { rebuildStylesheetIfDue } from '#/services/stylesheetRebuild'
import { siteSettingsKey, type SiteSettings } from '#/siteSettings'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp, type App } from 'vue'
import { ScrollRestoration } from 'vue-router/experimental'
import AppFrame from './App.vue'

/** Starts the platform with the site's settings and returns the Vue app for the site to mount. */
export function createSiteApp(settings: SiteSettings = {}): App {
	// Checked first, so a mistake in the settings stops startup before anything runs.
	const pageComponents = joinPageComponents(settings.components)
	const routes = joinRoutes(settings.routes)

	// Frozen: what the site gave is what every component reads (siteSettings.ts).
	const started = Object.freeze({ ...settings, title: settings.title ?? 'My site' })
	document.title = started.title

	// Not waited for: the app shows now and follows sign-in when it's known; pages that need it
	// wait for it themselves (router). An admin's page then rebuilds the stylesheet if this release
	// didn't build it.
	void whenSignInKnown().then(() => {
		if (hasRole('admin')) void rebuildStylesheetIfDue()
	})

	const app = createApp(AppFrame)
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
	// The one list the editor and the pages build their blocks from.
	app.provide(pageComponentsKey, pageComponents)
	app.provide(siteSettingsKey, started)
	app.use(globalKeyPlugin)
	app.use(createPinia())
	app.use(VueQueryPlugin, { queryClient })
	// Each page keeps where it was scrolled (router/pagePlace.ts). Before the router, as the plugin
	// needs.
	const router = createSiteRouter(routes)
	app.use(ScrollRestoration, { router, ...pagePlace })
	app.use(router)

	// Fire-and-forget — palette computed refs update reactively when tokens arrive.
	// /styles/sf-system CSS is served from edge cache so the stylesheet itself is instant.
	useThemeTokensStore().hydrate().catch(console.error)

	return app
}
