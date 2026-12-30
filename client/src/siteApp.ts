// The site's app, as Vue's server-rendering guide makes one: a fresh app with its own router, store
// and query client each time, and nothing that needs a browser, so a page can be drawn with it
// ahead of time as well as in the browser. The browser's start-up is start.ts's.
import { siteOriginKey } from '#/composables/usePublicPageHead'
import { joinPageComponents, pageComponentsKey } from '#/config/editor/pageComponents'
import type { InvalidContent } from '#/editor/pageRenderer/index'
import {
	contentDocumentKey,
	contentRefusedKey,
	settingsRefusedKey,
	type SettingsRefused,
} from '#/editor/publishedPage'
import { createSiteRouter } from '#/router/index'
import { pagePlace } from '#/router/pagePlace'
import { joinRoutes } from '#/router/routes'
import { siteDataKey, type AllSiteData } from '#/siteData/siteData'
import type { SiteSettings } from '#/siteSettings'
import { VueQueryPlugin, type QueryClient } from '@tanstack/vue-query'
import { createPinia, type Pinia } from 'pinia'
import type { App, CreateAppFunction, Plugin } from 'vue'
import type { Router, RouterHistory } from 'vue-router'
import { ScrollRestoration } from 'vue-router/experimental'
import AppFrame from './App.vue'

/** The site's app, made with the site's settings; the settings are checked first, so a mistake
 * stops it before anything is made. */
export function createSiteApp(
	settings: SiteSettings,
	environment: {
		/** Vue's `createApp`, or `createSSRApp` for an app drawn on a server or hydrated in a browser. */
		createApp: CreateAppFunction<Element>
		/** The router's history: the browser's, or memory's. */
		history: RouterHistory
		/** The document a page's content is built in (contentDocumentKey). */
		contentDocument: Document
		/** The app's query client: the browser's says when a read fails and asks again
		 * (config/queryClient.ts); a page drawn ahead of time does neither. */
		queryClient: QueryClient
		/** Where the pages' `useHead` writes their titles and tags: unhead's client head in a browser,
		 * its server head where a page is drawn ahead of time. */
		head: Plugin
		/** The site's own address (`https://example.com`), which its pages' heads are made with: the
		 * one its server names, whichever address the page was opened at. */
		siteOrigin: string
		/** The site's saved data: reactive in a browser, where it's filled in and changed; as it was read
		 * where a page is drawn ahead of time. */
		siteData: AllSiteData
		/** Told when a page's content can't be drawn, which the page then says; where a page is drawn
		 * ahead of time, so the admin is told. */
		onContentRefused?: (refusal: InvalidContent) => void
		/** Told what's wrong with components' settings on the pages drawn, where they're drawn ahead of time. */
		onSettingsRefused?: SettingsRefused
	},
): { app: App; router: Router; pinia: Pinia; queryClient: QueryClient } {
	const pageComponents = joinPageComponents(settings.components)
	const routes = joinRoutes(settings.routes)

	const app = environment.createApp(AppFrame)
	// The one list the editor and the pages build their blocks from.
	app.provide(pageComponentsKey, pageComponents)
	app.provide(siteDataKey, environment.siteData)
	app.provide(contentDocumentKey, environment.contentDocument)
	app.provide(siteOriginKey, environment.siteOrigin)
	if (environment.onContentRefused) app.provide(contentRefusedKey, environment.onContentRefused)
	if (environment.onSettingsRefused)
		app.provide(settingsRefusedKey, environment.onSettingsRefused)
	const pinia = createPinia()
	app.use(pinia)
	const { queryClient } = environment
	app.use(VueQueryPlugin, { queryClient })
	app.use(environment.head)
	// Each page keeps where it was scrolled (router/pagePlace.ts); it does nothing outside a browser.
	// Before the router, as the plugin needs.
	const router = createSiteRouter(routes, environment.history)
	app.use(ScrollRestoration, { router, ...pagePlace })
	app.use(router)
	return { app, router, pinia, queryClient }
}
