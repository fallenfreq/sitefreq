import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import type { ThemeChoices } from '@sitefreq/api/enabledList'
import { useQuery, type QueryClient } from '@tanstack/vue-query'
import type { inferRouterOutputs } from '@trpc/server'

/** The site's themes as the server has them: those on, in order, the light and the dark one, and every
 * installed release. */
export type SiteThemes = inferRouterOutputs<AppRouter>['siteDesign']['themes']

/** What's published of them, as an admin chooses it. */
export const choicesOf = ({ enabled, modes }: SiteThemes): ThemeChoices => ({
	list: enabled,
	modes,
})

export const siteThemesKey = ['siteThemes']

/** For admins. */
export const useSiteThemes = () =>
	useQuery({ queryKey: siteThemesKey, queryFn: () => trpc.siteDesign.themes.query() })

// Starts with the site's, so it's read again when those are (reloadSiteThemes).
const pickableThemesKey = [...siteThemesKey, 'pickable']

/** The themes a person can pick as their own light or dark one, by class and name. For anyone. */
export const usePickableThemes = () =>
	useQuery({
		queryKey: pickableThemesKey,
		queryFn: () => trpc.themes.listPickable.query(),
	})

/** Shows these as the site's themes, known without reading them again, as after a publish. */
export function showSiteThemes(queryClient: QueryClient, themes: SiteThemes): void {
	queryClient.setQueryData(siteThemesKey, themes)
	void queryClient.invalidateQueries({ queryKey: pickableThemesKey })
}

/** Reads the themes again where they're shown, after a design save made elsewhere on the page. */
export const reloadSiteThemes = (queryClient: QueryClient) =>
	queryClient.invalidateQueries({ queryKey: siteThemesKey })
