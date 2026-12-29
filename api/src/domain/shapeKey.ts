// What a theme's rule styles, its shape (T-185's "Shapes don't change"), the shape as warnings name
// it, and the shape written as text: its key, unique per release, so the database refuses the same
// shape twice. The key describes the shape, never the CSS selector the stylesheet writes for it: a
// stored key never changes, and how selectors are written will.
import { SHAPE_RELATIONS } from '../schemas/theme.js'
import { byCodeUnit } from './codeUnits.js'
import type { ThemeFile } from './themeFile.js'

type FileRule = NonNullable<ThemeFile['rules']>[number]

// As `theme_rules` and `theme_rule_classes` hold it; null: the shape hasn't one.
export interface Shape {
	element: string | null
	decoration: string | null
	keyboardFocus: boolean
	// Its styled element's state classes apply whether or not their browser states do.
	inAnyState: boolean
	relation: (typeof SHAPE_RELATIONS)[number] | null
	// The classes the styled element wears, and those the element its relation names wears.
	styled: readonly string[]
	related: readonly string[]
}

export function shapeOfRule(rule: FileRule): Shape {
	// The file's schema allows at most one relation.
	const [related] = SHAPE_RELATIONS.flatMap((relation) => {
		const classes = rule[relation]
		return classes === undefined ? [] : [{ relation, classes }]
	})
	return {
		element: rule.element ?? null,
		decoration: rule.decoration ?? null,
		keyboardFocus: rule.keyboardFocus ?? false,
		inAnyState: rule.inAnyState ?? false,
		relation: related?.relation ?? null,
		styled: rule.classes,
		related: related?.classes ?? [],
	}
}

/** The most characters a shape's key may have: its column's length (schemas/theme.ts). */
export const LONGEST_SHAPE_KEY = 2048

// The same shape always gives the same text: its classes are sets, so sorted, and what it hasn't
// is left out.
export function shapeKey(shape: Shape): string {
	return JSON.stringify({
		...(shape.element === null ? {} : { element: shape.element }),
		...(shape.decoration === null ? {} : { decoration: shape.decoration }),
		...(shape.keyboardFocus ? { keyboardFocus: true } : {}),
		...(shape.inAnyState ? { inAnyState: true } : {}),
		...(shape.relation === null ? {} : { relation: shape.relation }),
		styled: [...shape.styled].sort(byCodeUnit),
		...(shape.related.length === 0 ? {} : { related: [...shape.related].sort(byCodeUnit) }),
	})
}

// A rule as the author would know it: its classes, element, decoration and relation.
export function ruleLabel({
	element,
	styled,
	decoration,
	keyboardFocus,
	inAnyState,
	relation,
	related,
}: Shape) {
	const classes = (names: readonly string[]) => names.map((name) => `.${name}`).join('')
	const own = `${element ?? ''}${classes(styled)}${keyboardFocus ? ':focus-visible' : ''}${decoration === null ? '' : `::${decoration}`}`
	const words = { inside: 'inside', hasChild: 'with a child', has: 'with' } as const
	return `the rule for ${own}${inAnyState ? ' in any state' : ''}${relation === null ? '' : ` ${words[relation]} ${classes(related)}`}`
}
