import { usePageQuery } from '#/composables/usePageQuery'
import { trpc } from '#/trpc'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

/** The slug of the home page, which is drawn at `/` (HomeView). */
export { HOME_SLUG } from '@sitefreq/api/publicPageReads'

// A page's data and info. Loads it, shows nothing — the caller decides what to do with it.
// Admins also get unpublished pages. No slug, no request.
export const usePage = (slug: MaybeRefOrGetter<string | null>) => {
	const input = () => ({ slug: toValue(slug) ?? '' })
	const query = usePageQuery(
		{
			public: {
				queryKey: () => publicPageReads.page.queryKey(input()),
				read: (): Promise<PublicPageReadOutputs['page']> =>
					trpc.publicPages.getBySlug.query(input()),
			},
			admin: {
				queryKey: () => ['page', input().slug, true],
				read: () => trpc.adminPages.getBySlug.query(input()),
			},
		},
		{ enabled: computed(() => !!toValue(slug)) },
	)

	// Not found is the server's answer; a read that failed is the toast's to explain
	// (services/errors.ts), and the caller's to name.
	return {
		page: computed(() => query.data.value ?? null),
		notFound: computed(() => query.data.value === null),
		loadFailed: query.isLoadingError,
	}
}
