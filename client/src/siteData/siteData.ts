import type { SiteData } from '@sitefreq/api/appRouter'
import type { DataValues } from '@sitefreq/shared/dataInText'
import { SITE_DATA_ID } from '@sitefreq/shared/pageDocument'
import { STARTING_SITE_DATA } from '@sitefreq/shared/siteData'
import superjson from 'superjson'
import { inject, watch, type InjectionKey } from 'vue'

export type { SiteData }

/** Every entry's value, by name: the platform's, with their types, and those an admin added (T-316). */
export type AllSiteData = SiteData & DataValues

/** The app's saved data, reactive, as one object for all its components (siteApp.ts). */
export const siteDataKey: InjectionKey<AllSiteData> = Symbol('siteData')

/** The app's saved data, every entry of it, in a component's setup. */
export function useAllSiteData(): AllSiteData {
	const siteData = inject(siteDataKey)
	if (!siteData) throw new Error("The app was started without the site's saved data")
	return siteData
}

/**
 * The site's saved data, which an admin changes on the Data page (docs/sites.md, "Its saved data"),
 * in a component's setup. It follows changes, so read it where it's used: `siteData.siteTitle` in a
 * template or a computed.
 */
export const useSiteData = (): Readonly<SiteData> => useAllSiteData()

/** Tells `changed` of each change of the data; answers with how to stop. */
export const onDataChange = (values: DataValues, changed: () => void) =>
	watch(() => ({ ...values }), changed)

/** What it is until it's known: a new site's. */
export const startingSiteData = (): AllSiteData => ({ ...STARTING_SITE_DATA })

/** Every entry's value, from the JSON text the server sends: on a page and in its calls. */
export const readSiteData = (json: string): AllSiteData =>
	superjson.deserialize<AllSiteData>({ json: JSON.parse(json) })

/** Puts what the server has now in the app's saved data: an entry deleted since goes. */
export function takeSiteData(siteData: AllSiteData, json: string): void {
	const now = readSiteData(json)
	for (const name of Object.keys(siteData))
		if (!Object.hasOwn(now, name)) Reflect.deleteProperty(siteData, name)
	Object.assign(siteData, now)
}

/** What the server wrote in this page; null when it wrote none (it couldn't be read, or the page is
 * from Vite's dev server). */
export function siteDataInPage(): AllSiteData | null {
	const text = document.getElementById(SITE_DATA_ID)?.textContent
	return text ? readSiteData(text) : null
}
