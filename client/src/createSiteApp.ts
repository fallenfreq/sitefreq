import './assets/main.css'

import type { ComponentData } from '#/config/editor/editorComponents'
import { joinPageComponents, pageComponentsKey } from '#/config/editor/pageComponents'
import { queryClient } from '#/config/queryClient'
import globalKeyPlugin from '#/plugins/globalKeyPlugin'
import { createSiteRouter } from '#/router/index'
import { pagePlace } from '#/router/pagePlace'
import { joinRoutes, type SiteRoute } from '#/router/routes'
import { notifyError, notifyNotLoaded } from '#/services/errors'
import { whenSignInKnown } from '#/services/session'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp, type Component, type App as VueApp } from 'vue'
import { ScrollRestoration } from 'vue-router/experimental'
import App from './App.vue'

/** What a site hands the platform at startup. Each is optional; a change needs a rebuild. */
export interface SiteSettings {
	/** The browser tab's title. Pages don't set their own. */
	title?: string
	/** The site's own page components, after the platform's. */
	components?: readonly ComponentData[]
	/**
	 * The site's own pages and redirects. Their addresses can't start with a first part the
	 * platform's pages use.
	 */
	routes?: readonly SiteRoute[]
	/**
	 * The site's nav, in the header. Without it, SiteNav with the title. SiteNav draws the account
	 * button; a nav of the site's own draws accountLinks its own way.
	 */
	navigation?: Component
	/** The brand in the nav the platform draws when the site gives none. Without it, the title. */
	brand?: Component
	/** The site's footer. Without it, a plain footer with the title. */
	footer?: Component
}

/** Starts the platform with the site's settings and returns the app for the site to mount. */
export function createSiteApp(settings: SiteSettings = {}): VueApp {
	// Checked first, so a mistake in the settings stops startup before anything runs.
	const pageComponents = joinPageComponents(settings.components)
	const routes = joinRoutes(settings.routes)

	const title = settings.title ?? 'My site'
	document.title = title

	// Not waited for: the app shows now and follows sign-in when it's known; pages that need it
	// wait for it themselves (router).
	whenSignInKnown()

	const { navigation, brand, footer } = settings
	const app = createApp(App, { title, navigation, brand, footer })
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
