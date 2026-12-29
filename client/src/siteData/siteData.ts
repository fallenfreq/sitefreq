import type { SiteData } from '@sitefreq/api/appRouter'
import { SITE_DATA_ID } from '@sitefreq/shared/pageDocument'
import { STARTING_SITE_DATA } from '@sitefreq/shared/siteData'
import superjson from 'superjson'
import { inject, type InjectionKey } from 'vue'

export type { SiteData }

/** The app's saved data, reactive, as one object for all its components (siteApp.ts). */
export const siteDataKey: InjectionKey<SiteData> = Symbol('siteData')

/**
 * The site's saved data, which an admin changes on the Data page (docs/sites.md, "Its saved data"),
 * in a component's setup. It follows changes, so read it where it's used: `siteData.siteTitle` in a
 * template or a computed.
 */
export function useSiteData(): Readonly<SiteData> {
	const siteData = inject(siteDataKey)
	if (!siteData) throw new Error("The app was started without the site's saved data")
	return siteData
}

/** What it is until it's known: a new site's. */
export const startingSiteData = (): SiteData => ({ ...STARTING_SITE_DATA })

/** What the server wrote in this page; null when it wrote none (it couldn't be read, or the page is
 * from Vite's dev server). */
export function siteDataInPage(): SiteData | null {
	const text = document.getElementById(SITE_DATA_ID)?.textContent
	return text ? superjson.parse<SiteData>(text) : null
}
