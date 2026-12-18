// What a theme's rule styles, its shape (T-185's "Shapes don't change"), and the shape written as
// text: its key, unique per theme, so the database refuses the same shape twice. The key describes
// the shape, never the CSS selector the stylesheet writes for it: a stored key never changes, and
// how selectors are written will.
import type { PSEUDO_ELEMENTS_WITH_A_THEME_LOOK } from '@sitefreq/design-system/elements'
import { SHAPE_RELATIONS } from '../schemas/theme.js'
import type { ThemeFile } from './themeFile.js'

type FileRule = NonNullable<ThemeFile['rules']>[number]

// As `theme_rules` and `theme_rule_classes` hold it; null: the shape hasn't one.
export interface Shape {
	element: string | null
	decoration: (typeof PSEUDO_ELEMENTS_WITH_A_THEME_LOOK)[number] | null
	keyboardFocus: boolean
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
		relation: related?.relation ?? null,
		styled: rule.classes,
		related: related?.classes ?? [],
	}
}

// By code unit, not locale, so every machine sorts alike.
const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

// The same shape always gives the same text: its classes are sets, so sorted, and what it hasn't
// is left out.
export function shapeKey(shape: Shape): string {
	return JSON.stringify({
		...(shape.element === null ? {} : { element: shape.element }),
		...(shape.decoration === null ? {} : { decoration: shape.decoration }),
		...(shape.keyboardFocus ? { keyboardFocus: true } : {}),
		...(shape.relation === null ? {} : { relation: shape.relation }),
		styled: [...shape.styled].sort(byCodeUnit),
		...(shape.related.length === 0 ? {} : { related: [...shape.related].sort(byCodeUnit) }),
	})
}
