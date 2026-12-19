import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import type { inferRouterOutputs } from '@trpc/server'
import { defineStore } from 'pinia'
import { ref } from 'vue'

type RouterOutputs = inferRouterOutputs<AppRouter>
export type ThemeToken = RouterOutputs['themes']['listEnabledTokens'][number]
export type CollapseThreshold = RouterOutputs['themes']['listCollapseThresholds'][number]

// Source of truth for sf-* token enumeration + resolved values in the editor: the list stored
// with the stylesheet. Hydrated at app startup (fire-and-forget from createSiteApp.ts), and again
// after an admin's page stores a rebuilt stylesheet. Components read via computed refs so any
// refetch propagates reactively.

export const useThemeTokensStore = defineStore('themeTokens', () => {
	// The enabled themes' tokens, one a name, as the stylesheet makes classes from them.
	const tokens = ref<ThemeToken[]>([])
	const collapseThresholds = ref<CollapseThreshold[]>([])
	const hydrated = ref(false)

	async function hydrate() {
		const [tokenRows, thresholdRows] = await Promise.all([
			trpc.themes.listEnabledTokens.query(),
			trpc.themes.listCollapseThresholds.query(),
		])
		tokens.value = tokenRows
		collapseThresholds.value = thresholdRows
		hydrated.value = true
	}

	return { tokens, collapseThresholds, hydrated, hydrate }
})
