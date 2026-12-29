// A theme's rules as CSS (T-185's shapes; T-190's plan, Shapes). Each rule is one shape: its
// selector, the cascade layer and order it is written in, and what its block declares: its own
// settings, the made properties it joins, and the formula parts and steps those values read. The
// build's pass decides what of a rule is kept (stylesheetBuilder.ts); this writes where it goes.
import { PSEUDO_ELEMENTS_WITH_A_THEME_LOOK } from '@sitefreq/design-system/elements'
import type { ClassKind } from '@sitefreq/design-system/vocabulary'
import type { Shape } from '../shapeKey.js'
import { KIND_SORT_ORDER, KIND_TO_LAYER, type Layer } from '../types.js'

// What the stylesheet needs to know of a class a rule names.
export interface ClassFacts {
	kind: ClassKind
	order: number
	// Its state's pseudo-classes, which its rules also apply under.
	pseudoClasses: readonly string[]
}

export interface ShapeCss {
	selector: string
	// The selector rewritten for the blocks components draw, or null: written as it is, so it
	// styles only plain blocks.
	forComponentBlocks: string | null
	layer: Layer
	// The highest order number over its classes, `sl-` classes aside.
	order: number
	declarations: [string, string][]
	// The box a decoration is placed against (`position: absolute`), which gets
	// `position: relative`: the selector without its decoration.
	placesDecorationIn?: string
}

/** Where a rule's block is written: its selector, the box without its decoration, its layer and
 * its order. Its classes and decoration are this release's: the pass leaves out a rule naming one
 * it hasn't, so a lookup failing here is a bug. */
export function placeOfRule(
	shape: Shape,
	classes: ReadonlyMap<string, ClassFacts>,
): Pick<ShapeCss, 'selector' | 'layer' | 'order'> & { box: string } {
	const factsOf = (name: string) => {
		const facts = classes.get(name)
		if (!facts) throw new Error(`The class ${name} isn't in the list`)
		return { name, ...facts }
	}
	const styled = shape.styled.map(factsOf)
	const related = shape.related.map(factsOf)
	const box = boxSelector(shape, styled, related)
	// `sl-` classes are fixed CSS's, so they don't choose a theme rule's layer.
	const choosing = [...styled, ...related].filter(({ kind }) => kind !== 'layout')
	const highest = choosing.reduce<ClassKind | undefined>(
		(top, { kind }) =>
			top === undefined || KIND_SORT_ORDER[kind] > KIND_SORT_ORDER[top] ? kind : top,
		undefined,
	)
	return {
		box,
		selector: box + decorationSelector(shape.decoration),
		// Keyboard focus is a state with no class, so its rules go in the states' layer.
		layer: shape.keyboardFocus
			? KIND_TO_LAYER.state
			: highest === undefined
				? 'sf-element'
				: KIND_TO_LAYER[highest],
		order: Math.max(0, ...choosing.map(({ order }) => order)),
	}
}

// A decoration as the selector names it.
function decorationSelector(decoration: string | null): string {
	if (decoration === null) return ''
	if (!PSEUDO_ELEMENTS_WITH_A_THEME_LOOK.some((name) => name === decoration))
		throw new Error(`The decoration ${decoration} isn't in the list`)
	return `::${decoration}`
}

// Classes by kind, then name.
const byKindThenName = (
	a: { name: string; kind: ClassKind },
	b: { name: string; kind: ClassKind },
) =>
	KIND_SORT_ORDER[a.kind] - KIND_SORT_ORDER[b.kind]
	|| (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

// An element's classes, then their states' pseudo-classes, unless it's in any state.
function compound(worn: readonly ({ name: string } & ClassFacts)[], inAnyState = false): string {
	const sorted = worn.toSorted(byKindThenName)
	return (
		sorted.map(({ name }) => `.${name}`).join('')
		+ (inAnyState ? '' : sorted.flatMap(({ pseudoClasses }) => pseudoClasses).join(''))
	)
}

// The styled element with its relation to the other one, without the decoration.
function boxSelector(
	shape: Shape,
	styled: readonly ({ name: string } & ClassFacts)[],
	related: readonly ({ name: string } & ClassFacts)[],
): string {
	const own = `${shape.element ?? ''}${compound(styled, shape.inAnyState)}${shape.keyboardFocus ? ':focus-visible' : ''}`
	if (shape.relation === 'inside') return `${compound(related)} ${own}`
	if (shape.relation === 'hasChild') return `${own}:has(> ${compound(related)})`
	if (shape.relation === 'has') return `${own}:has(${compound(related)})`
	return own
}
