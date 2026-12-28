import type { ComponentData } from '#/config/editor/editorComponents'
import type { SiteRoute } from '#/router/routes'
import { inject, type Component, type InjectionKey } from 'vue'

/** What a site hands the platform at startup. Each is optional; a change needs a rebuild. */
export interface SiteSettings {
	/**
	 * The browser tab's title, and the site's name. Pages don't set their own. Without it,
	 * "My site".
	 */
	title?: string
	/** The site's own page components, after the platform's. Without it, the platform's only. */
	components?: readonly ComponentData[]
	/**
	 * The site's own pages and redirects. Their addresses can't start with a first part the
	 * platform's pages use, nor one the server answers itself (`/trpc`, `/auth`…). One wins over a
	 * made page at the same address. The site's build reads them in Node (docs/sites.md, "Its
	 * settings"). Without it, the platform's only.
	 */
	routes?: readonly SiteRoute[]
	/**
	 * The site's nav, in the header. SiteNav draws the account button; a nav of the site's own draws
	 * accountLinks its own way. Without it, a SiteNav with no links, only the brand and the account
	 * button.
	 */
	navigation?: Component
	/**
	 * The brand in the nav the platform draws when the site gives none. Without it, the title,
	 * linking home.
	 */
	brand?: Component
	/** The site's footer. Without it, a BasicFooter with the title. */
	footer?: Component
}

/**
 * The settings the site started with, the title filled in when it gave none. Fixed once the app
 * starts, as they come from the site's code, so not reactive.
 */
export type StartedSiteSettings = Readonly<
	SiteSettings & {
		/** The site's title, or "My site" when it gave none. */
		title: string
	}
>

export const siteSettingsKey: InjectionKey<StartedSiteSettings> = Symbol('siteSettings')

/**
 * The site's settings, in a component's setup: the page frame's, or a site's own (its footer
 * names the site by the title).
 */
export function useSiteSettings(): StartedSiteSettings {
	const settings = inject(siteSettingsKey)
	if (!settings) throw new Error('The app was started without its site settings')
	return settings
}
