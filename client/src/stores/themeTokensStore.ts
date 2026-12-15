import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import type { inferRouterOutputs } from '@trpc/server'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

type RouterOutputs = inferRouterOutputs<AppRouter>
export type Theme = RouterOutputs['themes']['listEnabled'][number]
export type ThemeToken = RouterOutputs['themes']['listTokens'][number]
export type CollapseThreshold = RouterOutputs['themes']['listCollapseThresholds'][number]

// Source of truth for sf-* token enumeration + resolved values in the editor.
// Hydrated at app startup (fire-and-forget from createSiteApp.ts); refetched after
// theme mutations once those land. Components read via computed refs so any
// refetch propagates reactively.

export const useThemeTokensStore = defineStore('themeTokens', () => {
	// The enabled themes, in order, as the stylesheet writes them.
	const themes = ref<Theme[]>([])
	const tokens = ref<ThemeToken[]>([])
	const collapseThresholds = ref<CollapseThreshold[]>([])
	const hydrated = ref(false)

	// The main theme: the first enabled.
	const rootTheme = computed(() => themes.value[0])

	const rootTokens = computed<ThemeToken[]>(() => {
		const r = rootTheme.value
		if (!r) return []
		return tokens.value.filter((t) => t.themeId === r.id)
	})

	async function hydrate() {
		const [themeRows, tokenRows, thresholdRows] = await Promise.all([
			trpc.themes.listEnabled.query(),
			trpc.themes.listTokens.query(),
			trpc.themes.listCollapseThresholds.query(),
		])
		themes.value = themeRows
		tokens.value = tokenRows
		collapseThresholds.value = thresholdRows
		hydrated.value = true
	}

	return { themes, tokens, collapseThresholds, hydrated, rootTheme, rootTokens, hydrate }
})
