import { HOME_SLUG, usePage } from '#/composables/usePage'
import { useDefaultFrame } from '#/pageFrames/defaultFrame'
import { bareFrame, platformFrame } from '#/pageFrames/frames'
import { slugOfParts } from '@sitefreq/api/publicPageReads'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { RouteLocationNormalizedLoaded, RouteLocationResolved } from 'vue-router'

/**
 * The content of the frame a route's page is shown in: the one the page chose, or else the default. The
 * admin pages always have the platform's own (their route's meta), so a mistake in a site's can't take
 * the way back to them. While a page's isn't known yet, the one shown stays, or on a first load only
 * the page shows, so a page in a frame without a nav never shows one first.
 */
export function useShownFrame(
	route: MaybeRefOrGetter<RouteLocationNormalizedLoaded | RouteLocationResolved>,
) {
	// The page at the address, by the same read its view makes; none for any other route.
	const slug = computed(() => {
		const { name, params } = toValue(route)
		if (name === 'home') return HOME_SLUG
		return name === 'page' ? slugOfParts(params['slug']) : null
	})
	const { page, notFound, loadFailed } = usePage(slug)
	const defaultFrame = useDefaultFrame()

	const known = computed(() => {
		if (toValue(route).meta.platformFrame) return platformFrame
		if (slug.value && !page.value && !notFound.value && !loadFailed.value) return undefined
		// A frame at its own address is shown as it is, not in another.
		if (slug.value && page.value?.isFrame) return bareFrame
		return (slug.value && page.value?.frame?.content) || defaultFrame.value
	})
	return computed<unknown>((shown) => known.value ?? shown ?? bareFrame)
}
