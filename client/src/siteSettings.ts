import type { ComponentData } from '#/config/editor/editorComponents'
import type { SiteRoute } from '#/router/routes'
import { inject, type Component, type InjectionKey } from 'vue'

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

/** The settings the site started with, the title filled in when it gave none. Fixed once the app
 * starts, as they come from the site's code, so not reactive. */
export type StartedSiteSettings = Readonly<SiteSettings & { title: string }>

export const siteSettingsKey: InjectionKey<StartedSiteSettings> = Symbol('siteSettings')

/** The site's settings, in a component's setup: the page frame's, or a site's own (its footer
 * names the site by the title). */
export function useSiteSettings(): StartedSiteSettings {
	const settings = inject(siteSettingsKey)
	if (!settings) throw new Error('The app was started without its site settings')
	return settings
}
