import { editorComponents } from '#/config/editor/editorComponents'
import { useLayoutTokens } from '#/config/editor/layoutTokens'
import { useThemeTokensStore } from '#/stores/themeTokensStore'
import { computed } from 'vue'

/** A choice for a class row: its name after the prefix, and how the row says it. */
export interface ClassChoice {
	name: string
	label: string
}

export interface ClassTokenSpec {
	key: string
	prefix: string
	/** The row's choices, given the name the block wears after the prefix, or null for none. */
	options: (worn: string | null) => readonly ClassChoice[]
	default: string | null
}

export function useNodeClassTokens() {
	const store = useThemeTokensStore()
	const { breakpointOptions } = useLayoutTokens()
	const radius = (worn: string | null) => store.rangeChoices('radius', worn)
	const spacing = (worn: string | null) => store.rangeChoices('spacing', worn)
	// The breakpoints aren't tokens: each says only its name.
	const breakpoints = () => breakpointOptions.value.map((name) => ({ name, label: name }))

	// Keyed by the block's type in the editor: a component block's is its ID.
	const specs = computed<Record<string, ClassTokenSpec[]>>(() => ({
		[editorComponents.LayoutCard.uuid]: [
			{ key: 'radius', prefix: 'sf-radius-', options: radius, default: null },
			{ key: 'padding', prefix: 'sf-padding-', options: spacing, default: null },
		],
		[editorComponents.LayoutStack.uuid]: [
			{ key: 'gap', prefix: 'sf-gap-', options: spacing, default: null },
			{ key: 'padding', prefix: 'sf-padding-', options: spacing, default: null },
		],
		[editorComponents.LayoutColumns.uuid]: [
			{ key: 'gap', prefix: 'sf-gap-', options: spacing, default: null },
			{
				key: 'collapse',
				prefix: 'sl-collapse-',
				options: breakpoints,
				default: null,
			},
		],
		[editorComponents.LayoutCenter.uuid]: [
			{ key: 'gap', prefix: 'sf-gap-', options: spacing, default: null },
			{ key: 'padding', prefix: 'sf-padding-', options: spacing, default: null },
		],
		[editorComponents.LayoutSplit.uuid]: [
			{ key: 'gap', prefix: 'sf-gap-', options: spacing, default: null },
			{
				key: 'collapse',
				prefix: 'sl-collapse-',
				options: breakpoints,
				default: null,
			},
		],
		image: [
			{ key: 'radius', prefix: 'sf-radius-', options: radius, default: null },
		],
	}))

	return { specs }
}
