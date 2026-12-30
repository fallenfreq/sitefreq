import { usePageQuery } from '#/composables/usePageQuery'
import { trpc } from '#/trpc'
import { publicPageReads, type PublicPageReadOutputs } from '@sitefreq/api/publicPageReads'
import { useQuery } from '@tanstack/vue-query'
import { ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

const usePublicPages = () =>
	useQuery({
		queryKey: ['pages', 'public'],
		queryFn: () => trpc.publicPages.list.query(),
	})

const useAllPages = ({ enabled = ref(true) }: { enabled?: Ref<boolean> } = {}) =>
	useQuery({
		queryKey: ['pages', 'all'],
		queryFn: () => trpc.adminPages.list.query(),
		enabled,
	})

// The pages in a collection; admins also get unpublished ones. Both follow as they change: the
// address (one collection to the next) and sign-in, which can land after the page is up.
const usePagesByCollection = (collectionSlug: MaybeRefOrGetter<string>) => {
	const input = () => ({ collectionSlug: toValue(collectionSlug) })
	return usePageQuery({
		public: {
			queryKey: () => publicPageReads.collectionPages.queryKey(input()),
			read: (): Promise<PublicPageReadOutputs['collectionPages']> =>
				trpc.publicPages.listByCollection.query(input()),
		},
		admin: {
			queryKey: () => ['pages', 'collection', input().collectionSlug, true],
			read: () => trpc.adminPages.listByCollection.query(input()),
		},
	})
}

export { useAllPages, usePagesByCollection, usePublicPages }
