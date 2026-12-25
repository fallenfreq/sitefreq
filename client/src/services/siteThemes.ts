import { queryClient } from '#/config/queryClient'
import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { queryOptions, useQuery } from '@tanstack/vue-query'
import type { inferRouterOutputs } from '@trpc/server'

/** The site's themes as the server has them: those on, in order, and every installed release. */
export type SiteThemes = inferRouterOutputs<AppRouter>['siteDesign']['themes']
export type SiteRelease = SiteThemes['releases'][number]

export const siteThemesKey = ['siteThemes']

export const siteThemesQuery = queryOptions({
	queryKey: siteThemesKey,
	queryFn: () => trpc.siteDesign.themes.query(),
})

/** For admins. */
export const useSiteThemes = () => useQuery(siteThemesQuery)

/** Reads the themes again where they're shown, after a design save made elsewhere on the page. */
export const reloadSiteThemes = () => queryClient.invalidateQueries({ queryKey: siteThemesKey })
