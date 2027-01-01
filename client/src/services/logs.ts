import { trpc } from '#/trpc'
import type { AppRouter, LogRow } from '@sitefreq/api/appRouter'
import { useInfiniteQuery } from '@tanstack/vue-query'
import type { inferRouterOutputs } from '@trpc/server'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'

type Listed = inferRouterOutputs<AppRouter>['adminLogs']['list']
type Connected = Extract<Listed, { connected: true }>
/** Why the logs can't be read. */
export type NotConnected = Extract<Listed, { connected: false }>
export type { LogRow }

/** The site's recent logs, newest first, a page at a time: all, or problems only. */
export function useLogs(problemsOnly: MaybeRefOrGetter<boolean>) {
	const asked = computed(() => ({ problemsOnly: toValue(problemsOnly) }))
	const query = useInfiniteQuery({
		queryKey: ['logs', asked],
		queryFn: ({ pageParam }) => trpc.adminLogs.list.query({ ...asked.value, older: pageParam }),
		initialPageParam: null as Connected['older'],
		getNextPageParam: (page) => (page.connected ? page.older : null),
	})
	return {
		...query,
		/** Why they can't be read, or null: they can, or it isn't known yet. A refusal on a later page
		 * replaces the list too. */
		notConnected: computed(
			() =>
				query.data.value?.pages.find((page): page is NotConnected => !page.connected)
				?? null,
		),
		rows: computed(
			() =>
				query.data.value?.pages.flatMap((page) => (page.connected ? page.rows : [])) ?? [],
		),
	}
}
