// Where a theme may set a property (T-185's Properties): a look on any rule; what arranges and
// sizes a box's own content only on a box that holds no blocks, or on a decoration; what places a
// box only on the theme's own ::before and ::after. The places are the design system's.
import {
	THEME_PROPERTIES,
	THEMES_OWN_DECORATIONS,
	type ThemeProperty,
} from '@sitefreq/design-system/themeProperties'
import { VOCABULARY, type VocabularyClass } from '@sitefreq/design-system/vocabulary'
import { HOLDS_BLOCKS_BY_ELEMENT } from '@sitefreq/shared/elementsHoldingBlocks'
import type { Shape } from './shapeKey.js'

const PLACE_OF: ReadonlyMap<string, ThemeProperty['place']> = new Map(
	THEME_PROPERTIES.map(({ name, place }) => [name, place]),
)
const ELEMENT_HOLDS_BLOCKS: ReadonlyMap<string, boolean> = new Map(
	Object.entries(HOLDS_BLOCKS_BY_ELEMENT),
)
type Marker = Extract<VocabularyClass, { kind: 'element' }>
const MARKER_HOLDS_BLOCKS: ReadonlyMap<string, Marker['holdsBlocks']> = new Map(
	VOCABULARY.flatMap((entry) =>
		entry.kind === 'element' ? [[entry.name, entry.holdsBlocks]] : [],
	),
)
const OWN_DECORATIONS: readonly string[] = THEMES_OWN_DECORATIONS
const OWN_DECORATIONS_SAID = THEMES_OWN_DECORATIONS.map((name) => `::${name}`).join(' and ')

/**
 * Whether a rule's box may hold blocks, by its element and the classes it styles, never those its
 * relation names, which are another box's: any that says it holds none wins (a marker by its
 * meaning, `sf` deferring to its element; an element by the elements' list); none saying it, it may.
 */
export function mayHoldBlocks({ element, styled }: Pick<Shape, 'element' | 'styled'>): boolean {
	const answers = [
		...styled.map((name) => MARKER_HOLDS_BLOCKS.get(name)),
		element === null ? undefined : ELEMENT_HOLDS_BLOCKS.get(element),
	]
	return !answers.includes(false)
}

/** Why a rule may not set a property, plainly or by joining its formula; none if it may. */
export function outOfPlace(shape: Shape, property: string): string | undefined {
	const place = PLACE_OF.get(property)
	if (
		place === 'decorations'
		&& (shape.decoration === null || !OWN_DECORATIONS.includes(shape.decoration))
	)
		return `A theme may set ${property} only on its own decorations (${OWN_DECORATIONS_SAID}), as it places a box, and where boxes sit is the page's layout`
	if (place === 'ownContent' && shape.decoration === null && mayHoldBlocks(shape))
		return `A theme may set ${property} only on a box that holds no blocks, or on a decoration, as it arranges or sizes a box's content: nothing in this rule's element or classes says its box holds no blocks, and arranging an author's blocks is the page's layout`
	return undefined
}
