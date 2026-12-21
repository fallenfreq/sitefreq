import { trpc } from '#/trpc'
import type { AppRouter } from '@sitefreq/api/appRouter'
import {
	findToken,
	TOKENS_IN_FULL,
	type RangeName,
	type Token,
} from '@sitefreq/design-system/tokens'
import type { inferRouterOutputs } from '@trpc/server'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

type RouterOutputs = inferRouterOutputs<AppRouter>
export type ThemeToken = RouterOutputs['themes']['listEnabledTokens'][number]
export type CollapseThreshold = RouterOutputs['themes']['listCollapseThresholds'][number]

/** A theme token a picker offers for one setting, or the one a block wears. */
export interface TokenChoice {
	/** Its name in the setting: a range's step (`md`), a colour's name (`primary-5`). */
	name: string
	/** Its value, as the stylesheet writes it. */
	value: string
	deprecated: boolean
	/** How a picker says it. */
	label: string
}

/** How a picker says a choice: its name, marked when it's deprecated. */
export const choiceLabel = (name: string, deprecated: boolean) =>
	deprecated ? `${name} (deprecated)` : name

// Source of truth for sf-* token enumeration + resolved values in the editor: the list stored
// with the stylesheet. Hydrated at app startup (fire-and-forget from createSiteApp.ts), and again
// after an admin's page stores a rebuilt stylesheet. Components read via computed refs so any
// refetch propagates reactively. Every picker's choices come from `choices`, so what a picker
// offers, in what order, how it says it and how it knows what a block wears are decided here alone.

export const useThemeTokensStore = defineStore('themeTokens', () => {
	// The enabled themes' tokens, one a name, as the stylesheet makes classes from them, each saying
	// whether it's deprecated.
	const tokens = ref<ThemeToken[]>([])
	const collapseThresholds = ref<CollapseThreshold[]>([])
	const hydrated = ref(false)

	// Each with the spec's word on it, for its range and kind, in the spec's order: each range's
	// steps from first to last, then the semantic tokens. The stored list is in the stylesheet's
	// order, by name, which would put 2xl before base.
	const withSpec = computed(() => {
		const storedByName = new Map(tokens.value.map((stored) => [stored.name, stored]))
		return TOKENS_IN_FULL.flatMap(({ name }) => {
			const stored = storedByName.get(name)
			const spec = findToken(name)
			return stored && spec ? [{ stored, spec }] : []
		})
	})

	/** A setting's choices, in the spec's order, each by its name in the setting (`nameOf`, which
	 * gives none for a token of another setting): every token but the deprecated, and a deprecated
	 * one the block wears (`worn`), so the picker shows it, marked, as what's set. A name the block
	 * wears that isn't among them is no theme token. */
	function choices(
		nameOf: (spec: Token) => string | undefined,
		worn: string | null,
	): TokenChoice[] {
		return withSpec.value.flatMap(({ stored, spec }) => {
			const name = nameOf(spec)
			if (name === undefined || (stored.deprecated && name !== worn)) return []
			const { value, deprecated } = stored
			return [{ name, value, deprecated, label: choiceLabel(name, deprecated) }]
		})
	}

	/** A range's choices, each by its step: `rangeChoices('radius', '2')`. */
	const rangeChoices = (range: RangeName, worn: string | null) =>
		choices((spec) => (spec.range === range ? spec.step : undefined), worn)

	/** The colours' choices, each by its name without `--sf-` (`primary-5`, `danger`). */
	const colourChoices = (worn: string | null) =>
		choices(
			(spec) => (spec.kind === 'color-triplet' ? spec.name.slice('--sf-'.length) : undefined),
			worn,
		)

	async function hydrate() {
		const [tokenRows, thresholdRows] = await Promise.all([
			trpc.themes.listEnabledTokens.query(),
			trpc.themes.listCollapseThresholds.query(),
		])
		tokens.value = tokenRows
		collapseThresholds.value = thresholdRows
		hydrated.value = true
	}

	return { tokens, collapseThresholds, hydrated, hydrate, rangeChoices, colourChoices }
})
