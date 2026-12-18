// A theme's rules as CSS (T-185's shapes; T-190's plan, Shapes). Each rule is one shape: its
// selector, the cascade layer and order it is written in, and what its block declares: its own
// settings, the made properties it joins, and the formula parts and steps those values read.
import type { ClassKind } from '@sitefreq/design-system/vocabulary'
import { ValidationError } from '../errors.js'
import type { ThemeFile, ThemeValue } from '../themeFile.js'
import { KIND_SORT_ORDER, KIND_TO_LAYER, type Layer } from '../types.js'
import type { ThemePartsCss, ValueTarget } from './themePartsCss.js'

type Rule = NonNullable<ThemeFile['rules']>[number]

// What the stylesheet needs to know of a class a rule names.
export interface ClassFacts {
	kind: ClassKind
	order: number
	// Its state's pseudo-classes, which its rules also apply under.
	pseudoClasses: readonly string[]
}

export interface ShapeCss {
	selector: string
	layer: Layer
	// The highest order number over its classes, `sl-` classes aside.
	order: number
	declarations: [string, string][]
	// The box a decoration is placed against (`position: absolute`), which gets
	// `position: relative`: the selector without its decoration.
	placesDecorationIn?: string
}

const DECORATIONS = { before: '::before', after: '::after', placeholder: '::placeholder' }

export function themeShapes(
	file: ThemeFile,
	// The enabled themes by id, for a parent's made properties.
	files: ReadonlyMap<string, ThemeFile>,
	parts: ThemePartsCss,
	classes: ReadonlyMap<string, ClassFacts>,
): ShapeCss[] {
	const factsOf = (name: string) => {
		const facts = classes.get(name)
		if (!facts)
			throw new ValidationError(
				`${file.name} names the class ${name}, which isn't in the list`,
			)
		return { name, ...facts }
	}
	return (file.rules ?? []).map((rule) => {
		const styled = rule.classes.map(factsOf)
		const related = (rule.inside ?? rule.hasChild ?? rule.has ?? []).map(factsOf)
		const box = boxSelector(rule, styled, related)
		const decoration = rule.decoration === undefined ? '' : DECORATIONS[rule.decoration]
		// `sl-` classes are fixed CSS's, so they don't choose a theme rule's layer.
		const choosing = [...styled, ...related].filter(({ kind }) => kind !== 'layout')
		const highest = choosing.reduce<ClassKind | undefined>(
			(top, { kind }) =>
				top === undefined || KIND_SORT_ORDER[kind] > KIND_SORT_ORDER[top] ? kind : top,
			undefined,
		)
		const placed = rule.properties?.['position']?.value === 'absolute' && decoration !== ''
		return {
			selector: box + decoration,
			// Keyboard focus is a state with no class, so its rules go in the states' layer.
			layer: rule.keyboardFocus
				? KIND_TO_LAYER.state
				: highest === undefined
					? 'sf-element'
					: KIND_TO_LAYER[highest],
			order: Math.max(0, ...choosing.map(({ order }) => order)),
			declarations: shapeDeclarations(file, files, parts, rule),
			...(placed ? { placesDecorationIn: box } : {}),
		}
	})
}

// Classes by kind, then name.
const byKindThenName = (
	a: { name: string; kind: ClassKind },
	b: { name: string; kind: ClassKind },
) =>
	KIND_SORT_ORDER[a.kind] - KIND_SORT_ORDER[b.kind]
	|| (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)

// An element's classes, then their states' pseudo-classes.
function compound(worn: readonly ({ name: string } & ClassFacts)[]): string {
	const sorted = worn.toSorted(byKindThenName)
	return (
		sorted.map(({ name }) => `.${name}`).join('')
		+ sorted.flatMap(({ pseudoClasses }) => pseudoClasses).join('')
	)
}

// The styled element with its relation to the other one, without the decoration.
function boxSelector(
	rule: Rule,
	styled: readonly ({ name: string } & ClassFacts)[],
	related: readonly ({ name: string } & ClassFacts)[],
): string {
	const own = `${rule.element ?? ''}${compound(styled)}${rule.keyboardFocus ? ':focus-visible' : ''}`
	if (rule.inside) return `${compound(related)} ${own}`
	if (rule.hasChild) return `${own}:has(> ${compound(related)})`
	if (rule.has) return `${own}:has(${compound(related)})`
	return own
}

const byName = <T>([a]: [string, T], [b]: [string, T]) => (a < b ? -1 : a > b ? 1 : 0)

// What a shape's block declares: its settings, each made property it joins with that property's
// formula, and the formula parts and steps those values read.
function shapeDeclarations(
	file: ThemeFile,
	files: ReadonlyMap<string, ThemeFile>,
	parts: ThemePartsCss,
	rule: Rule,
): [string, string][] {
	const declared = new Map<string, string>()
	const declare = (name: string, css: string) => {
		const already = declared.get(name)
		if (already !== undefined && already !== css)
			throw new ValidationError(
				`A rule of ${file.name} gives ${name} two values: ${already} and ${css}`,
			)
		declared.set(name, css)
	}
	const write = (
		owner: ThemeFile,
		target: ValueTarget,
		cssName: string,
		value: ThemeValue | null,
	) => {
		const { css, declarations } = parts.writeValue(owner, target, value)
		declare(cssName, css)
		for (const [name, step] of declarations) declare(name, step)
	}
	const sorted = <T>(map: Partial<Record<string, T>> | undefined) =>
		Object.entries(map ?? {})
			.flatMap(([name, given]): [string, T][] => (given === undefined ? [] : [[name, given]]))
			.toSorted(byName)

	for (const [name, { value }] of sorted(rule.properties))
		write(file, { kind: 'property', name }, name, value)
	for (const [name, { value }] of sorted(rule.specParts))
		write(file, { kind: 'specPart', name }, name, value)
	for (const [name, { value }] of sorted(rule.parts)) {
		const target = { kind: 'part', whose: 'own', name } as const
		write(file, target, parts.partName(file, target), value)
	}
	for (const [name, { value }] of sorted(rule.parentParts)) {
		const target = { kind: 'part', whose: 'parent', name } as const
		write(file, target, parts.partName(file, target), value)
	}
	for (const property of rule.makes ?? []) {
		const maker = makerOf(file, files, property)
		const formula = maker.madeProperties?.[property]
		if (formula === undefined) throw new Error('makerOf found a theme that makes it')
		write(maker, { kind: 'property', name: property }, property, formula.value)
		// A made mask is a list of layers that each hide, as a scroll area's two fades are: the
		// fixed CSS shows only what every layer shows.
		if (property === 'mask-image') declare('mask-composite', 'intersect')
	}
	return [...declared]
}

// The theme whose formula a made property's shape takes: its own, else its nearest parent's (a
// child's shape may join its parent's made property).
function makerOf(
	file: ThemeFile,
	files: ReadonlyMap<string, ThemeFile>,
	property: string,
): ThemeFile {
	for (let at: ThemeFile | undefined = file; at !== undefined;) {
		if (at.madeProperties?.[property] !== undefined) return at
		at = at.parent === undefined ? undefined : files.get(at.parent)
	}
	throw new ValidationError(
		`A rule of ${file.name} makes ${property}, which neither it nor an enabled parent makes`,
	)
}
