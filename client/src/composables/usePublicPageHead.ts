import { useSiteSettings } from '#/siteSettings'
import { publicPageHead, type PublicPageHeadReads } from '@sitefreq/api/publicPageHead'
import { useHead } from '@unhead/vue'
import { computed, inject, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue'

/** The site's own address (`https://example.com`), which its pages' canonical addresses are made
 * with (createSiteApp's `siteOrigin`). */
export const siteOriginKey: InjectionKey<string> = Symbol('siteOrigin')

/** Keeps the page's head (its title and tags) in step with what it shows, as the server's answer
 * wrote it for its first page (T-279): one function makes both. */
export function usePublicPageHead(reads: MaybeRefOrGetter<PublicPageHeadReads>): void {
	const { title } = useSiteSettings()
	const origin = inject(siteOriginKey)
	if (origin === undefined) throw new Error("The app was started without the site's address")
	useHead(computed(() => publicPageHead(toValue(reads), { title, origin })))
}
