// The enabled themes' parts as CSS (T-185's Parts; T-190's plan, Parts). A part is a custom
// property named by its theme's class and its own name, joined by an underscore, which neither
// can hold, so two themes' parts never share a name: `--sfp-theme-root_fill-alpha`. A read falls
// back to the declaring theme's default, written in full at each read, so a default reading other
// parts uses the reading element's; a theme-wide value is read before it. A formula part, and each step of a
// "first that's set" that isn't a plain read, is declared on the shape whose value needs it, so it
// is worked out on that element and is unset when anything it reads is.
//
// A name the stylesheet makes holds a double hyphen after the class or the part's name, which
// neither can hold: `--sfp-theme-root_tint-base-color--theme-wide`, a step
// `--sfp-theme-root--background-color-1` (a property's or spec part's), `--sfp-theme-root_fill-color--1`
// (a part's) or `--sfp-theme-root_fill-color--default-1` (in a part's default).
import { ValidationError } from '../errors.js'
import type { ThemeFile, ThemeValue } from '../themeFile.js'
import { cssOfTokenRead, propertyOfTokenRead, readsColourTriplet } from './themeTokensCss.js'
import { type ReadWriters, cssOfThemeValue } from './themeValueCss.js'

type Part = NonNullable<ThemeFile['parts']>[string]
type Piece = Exclude<ThemeValue, readonly unknown[]>

interface KnownPart {
	cssName: string
	part: Part
	// The theme that declares it, whose reads its default and formula make.
	file: ThemeFile
}

// What a value sets, which names its steps.
export type ValueTarget =
	| { kind: 'property'; name: string }
	| { kind: 'specPart'; name: string }
	| { kind: 'part'; whose: 'own' | 'parent'; name: string }

// A value as CSS, and what its shape must also declare: the formula parts and steps it reads.
export interface WrittenValue {
	css: string
	declarations: [string, string][]
}

const THEME_WIDE = '--theme-wide'

export class ThemePartsCss {
	readonly #parts = new Map<string, KnownPart>()
	readonly #files = new Map<string, ThemeFile>()
	// Parts some enabled theme gives a theme-wide value, by their custom property.
	readonly #themeWide = new Set<string>()
	readonly #steps = new Set<string>()

	constructor(enabledThemes: readonly ThemeFile[]) {
		for (const file of enabledThemes) this.#files.set(file.id, file)
		for (const file of enabledThemes)
			for (const [name, part] of Object.entries(file.parts ?? {})) {
				const cssName = partCssName(file, name)
				this.#parts.set(cssName, { cssName, part, file })
			}
		for (const file of enabledThemes)
			for (const name of Object.keys(file.parentParts ?? {}))
				this.#themeWide.add(this.#find(file, 'parent', name).cssName)
	}

	#find(file: ThemeFile, whose: 'own' | 'parent', name: string): KnownPart {
		const owner = whose === 'own' ? file : this.#parentOf(file)
		const known = this.#parts.get(partCssName(owner, name))
		if (!known)
			throw new ValidationError(
				`${file.name} reads ${whose === 'own' ? 'its' : "its parent's"} part ${name}, which ${owner.name} hasn't`,
			)
		return known
	}

	#parentOf(file: ThemeFile): ThemeFile {
		const parent = file.parent === undefined ? undefined : this.#files.get(file.parent)
		if (!parent)
			throw new ValidationError(
				`${file.name} reads a parent's part, but its parent isn't enabled`,
			)
		return parent
	}

	// The custom property of a part a setting of `file` sets.
	partName(file: ThemeFile, { whose, name }: Extract<ValueTarget, { kind: 'part' }>): string {
		return this.#find(file, whose, name).cssName
	}

	// A setting's value: `file` is the setting's theme. A part cleared (`null`) is `initial`.
	writeValue(file: ThemeFile, target: ValueTarget, value: ThemeValue | null): WrittenValue {
		const declarations = new Map<string, string>()
		if (value === null) return { css: 'initial', declarations: [] }
		const css = this.#write(
			file,
			value,
			stepNamer(this.#stepPrefix(file, target)),
			declarations,
			[],
		)
		return { css, declarations: [...declarations] }
	}

	#stepPrefix(file: ThemeFile, target: ValueTarget): (n: number) => string {
		if (target.kind === 'part') {
			const { cssName } = this.#find(file, target.whose, target.name)
			return (n) => `${cssName}--${n}`
		}
		const what = target.kind === 'specPart' ? target.name.replace(/^--/, '') : target.name
		return (n) => `--sfp-${classOf(file)}--${what}-${n}`
	}

	// `reading` holds the parts whose formula or default is being written, so one that reads
	// itself, directly or through others, is refused rather than written for ever.
	#write(
		file: ThemeFile,
		value: ThemeValue,
		nextStep: () => string,
		declarations: Map<string, string>,
		reading: readonly string[],
	): string {
		const readWith = (piece: Piece, orElse?: string) =>
			this.#read(file, piece, orElse, declarations, reading)
		const writers: ReadWriters = {
			token: (read) => readWith(read),
			part: (name) => readWith({ part: name }),
			parentPart: (name) => readWith({ parentPart: name }),
			specPart: (name) => `var(${name})`,
			firstSet: (choices) => {
				// A choice that is itself "first that's set" is its own choices in its place.
				const flat = choices.flatMap((choice) =>
					typeof choice === 'object' && !Array.isArray(choice) && 'firstSet' in choice
						? choice.firstSet
						: [choice],
				)
				const last = flat.at(-1)
				if (last === undefined)
					throw new ValidationError('"First that\'s set" has no choices')
				// Named in the order the steps appear, so written first to last.
				const named = flat.slice(0, -1).map((choice) => {
					if (isPlainRead(choice)) return { read: choice }
					const step = nextStep()
					this.#steps.add(step)
					declarations.set(
						step,
						this.#write(file, choice, nextStep, declarations, reading),
					)
					return { step }
				})
				let css = this.#write(file, last, nextStep, declarations, reading)
				for (const choice of named.toReversed())
					css =
						'read' in choice
							? readWith(choice.read, css)
							: `var(${choice.step}, ${css})`
				return css
			},
		}
		return cssOfThemeValue(value, writers)
	}

	// A read, with what it falls back to when unset.
	#read(
		file: ThemeFile,
		piece: Piece,
		orElse: string | undefined,
		declarations: Map<string, string>,
		reading: readonly string[],
	): string {
		const withElse = (name: string, fallback: string | undefined) =>
			fallback === undefined ? `var(${name})` : `var(${name}, ${fallback})`
		if (typeof piece !== 'object') throw new Error('Only a read is read')
		// A colour token's read is wrapped in `rgb()`, so nothing falls back from it here: in "first
		// that's set" it's a step.
		if ('token' in piece)
			return readsColourTriplet(piece)
				? cssOfTokenRead(piece)
				: withElse(propertyOfTokenRead(piece), orElse)
		if ('specPart' in piece) return withElse(piece.specPart, orElse)
		const whose = 'part' in piece ? 'own' : 'parentPart' in piece ? 'parent' : undefined
		const name =
			'part' in piece ? piece.part : 'parentPart' in piece ? piece.parentPart : undefined
		if (whose === undefined || name === undefined) throw new Error('Only a read is read')
		const known = this.#find(file, whose, name)
		const { cssName, part } = known
		if (reading.includes(cssName))
			throw new ValidationError(`${known.file.name}'s part ${name} reads itself`)
		if (part.formula !== undefined) {
			if (!declarations.has(cssName)) {
				const formula = this.#write(
					known.file,
					part.formula,
					stepNamer((n) => `${cssName}--${n}`),
					declarations,
					[...reading, cssName],
				)
				declarations.set(cssName, formula)
			}
			return withElse(cssName, orElse)
		}
		const ownDefault =
			part.default === undefined
				? orElse
				: this.#write(
						known.file,
						part.default,
						stepNamer((n) => `${cssName}--default-${n}`),
						declarations,
						[...reading, cssName],
					)
		const fallback = this.#themeWide.has(cssName)
			? withElse(`${cssName}${THEME_WIDE}`, ownDefault)
			: ownDefault
		return withElse(cssName, fallback)
	}

	// A theme's theme-wide values, written where it starts: each reads only tokens (T-185's limits).
	themeWideDeclarations(file: ThemeFile): [string, string][] {
		return Object.entries(file.parentParts ?? {}).flatMap(([name, setting]) => {
			if (setting === undefined) return []
			const cssName = `${this.#find(file, 'parent', name).cssName}${THEME_WIDE}`
			const refused = () => {
				throw new ValidationError(
					`${file.name}'s theme-wide value for ${name} reads something other than a token`,
				)
			}
			const css = cssOfThemeValue(setting.value, {
				token: cssOfTokenRead,
				part: refused,
				parentPart: refused,
				specPart: refused,
				firstSet: refused,
			})
			return [[cssName, css]]
		})
	}

	// Every part of the enabled themes, and every step written so far, registered once, outside
	// layers and scopes: registering is what stops a part that doesn't pass down reaching the boxes
	// inside, and its starting value is unset. So it's written after every value.
	registrations(): string {
		const registered = [
			...[...this.#parts.values()].map(({ cssName, part }) => ({
				cssName,
				passesDown: part.passesDown === true,
			})),
			...[...this.#steps].map((cssName) => ({ cssName, passesDown: false })),
		]
		return registered
			.map(
				({ cssName, passesDown }) =>
					`@property ${cssName} {\n\tsyntax: '*';\n\tinherits: ${passesDown};\n}`,
			)
			.join('\n')
	}

	// The parts that pass down, by their custom property.
	passedDown(): string[] {
		return [...this.#parts.values()]
			.filter(({ part }) => part.passesDown)
			.map(({ cssName }) => cssName)
	}

	// The parts that don't pass down.
	keptByTheirBox(): string[] {
		return [...this.#parts.values()]
			.filter(({ part }) => !part.passesDown)
			.map(({ cssName }) => cssName)
	}
}

const classOf = (file: ThemeFile): string => {
	if (file.class === undefined) throw new ValidationError(`${file.name} has parts but no class`)
	return file.class
}

export const partCssName = (file: ThemeFile, name: string) => `--sfp-${classOf(file)}_${name}`

// Steps numbered from 1 in the order they're asked for.
function stepNamer(name: (n: number) => string): () => string {
	let count = 0
	return () => name(++count)
}

// A choice CSS can fall back from directly: a read written as `var()`. A colour token read is
// wrapped in `rgb()`, so it's a step.
function isPlainRead(choice: ThemeValue): choice is Piece {
	if (typeof choice !== 'object' || Array.isArray(choice)) return false
	if ('token' in choice) return !readsColourTriplet(choice)
	return 'part' in choice || 'parentPart' in choice || 'specPart' in choice
}
