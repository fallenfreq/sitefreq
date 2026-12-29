import { usePageQuery } from '#/composables/usePageQuery'
import { readPublishedPage, trpc } from '#/trpc'
import { publicPageReads } from '@sitefreq/api/publicPageReads'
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
				read: () => readPublishedPage(input().slug),
			},
			// As the public copy holds it: the content parsed. The editor's own reads keep the text.
			admin: {
				queryKey: () => ['page', input().slug, true],
				read: async () => {
					const page = await trpc.adminPages.getBySlug.query(input())
					if (!page) return null
					const { contentJson, ...details } = page
					const content: unknown = JSON.parse(contentJson)
					return { ...details, content }
				},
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
