import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import type { inferRouterOutputs } from '@trpc/server'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

type Listed = inferRouterOutputs<AppRouter>['adminPictures']['list']
/** An uploaded picture, as the list gives it. */
export type Picture = Listed['pictures'][number]

const picturesKey = ['pictures']

/** The pictures uploaded, newest first, a page at a time: all, or those a search finds. */
export function usePictures(
	search: MaybeRefOrGetter<string>,
	isUnused: MaybeRefOrGetter<boolean> = false,
) {
	const asked = computed(() => ({ search: toValue(search).trim(), isUnused: toValue(isUnused) }))
	const query = useInfiniteQuery({
		queryKey: [...picturesKey, 'list', asked],
		queryFn: ({ pageParam }) =>
			trpc.adminPictures.list.query({ ...asked.value, cursor: pageParam }),
		initialPageParam: null as Listed['next'],
		getNextPageParam: ({ next }) => next,
		// The pictures shown stay while a search looks for others.
		placeholderData: keepPreviousData,
	})
	return {
		...query,
		pictures: computed(() => query.data.value?.pages.flatMap((page) => page.pictures) ?? []),
	}
}

/** The space the site's pictures take. */
export const useSpaceUsed = () =>
	useQuery({
		queryKey: [...picturesKey, 'space'],
		queryFn: () => trpc.adminPictures.space.query(),
	})

/** What uses a picture: pages, and entries of the site's data. Asked afresh each time one is looked at,
 * as it says what may be deleted. */
export const usePictureUses = (pictureId: MaybeRefOrGetter<string>) =>
	useQuery({
		queryKey: [...picturesKey, 'uses', computed(() => toValue(pictureId))],
		queryFn: () => trpc.adminPictures.uses.query({ pictureId: toValue(pictureId) }),
		staleTime: 0,
	})

export const useDeletePicture = () =>
	useReloadingMutation(picturesKey, (pictureId: string) =>
		trpc.adminPictures.delete.mutate({ pictureId }),
	)

export const useDescribePicture = () =>
	useReloadingMutation(picturesKey, (input: { pictureId: string; description: string }) =>
		trpc.adminPictures.describe.mutate(input),
	)

export { picturesKey }
