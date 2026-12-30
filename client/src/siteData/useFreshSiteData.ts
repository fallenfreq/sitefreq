import { hasRole } from '#/services/session'
import { trpc } from '#/trpc'
import { useQuery } from '@tanstack/vue-query'
import { watch } from 'vue'
import { takeSiteData, useAllSiteData } from './siteData'

/** Reads the site's saved data again for an admin as a component opens and on coming back to the tab: an
 * entry is often added in another. */
export function useFreshSiteData(): void {
	const siteData = useAllSiteData()
	const { data } = useQuery({
		queryKey: ['publicSiteData'],
		queryFn: () => trpc.publicSiteData.get.query(),
		enabled: () => hasRole('admin'),
		gcTime: 0,
	})
	watch(data, (json) => {
		if (json !== undefined) takeSiteData(siteData, json)
	})
}
