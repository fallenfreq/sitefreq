import { useReloadingMutation } from '#/composables/useReloadingMutation'
import { trpc } from '#/trpc'
import { useQuery } from '@tanstack/vue-query'

const hostingKey = ['hosting']

/** The site's connection to its host, for its admin page. The key itself is never among it. */
export const useHosting = () =>
	useQuery({ queryKey: hostingKey, queryFn: () => trpc.adminHosting.get.query() })

/** Saves a pasted key once the host has taken it. Its form says why a save failed. */
export const useSaveHostingKey = () =>
	useReloadingMutation(
		hostingKey,
		(key: string) => trpc.adminHosting.saveKey.mutate({ key }),
		undefined,
		{ showsOwnError: true },
	).mutateAsync
