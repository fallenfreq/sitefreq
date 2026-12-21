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
//
// The build's pass fills it stage by stage (T-206): the themes that are on, their parts, the
// theme-wide values kept, then each default and formula, written once and reused at each read. A
// write gives its CSS, what its shape must also declare and the steps it names; the steps are
// registered only once the piece that wrote them is kept, so a piece left out leaves nothing behind.
// What can't be written is refused (BuildRefusal).
import { BuildRefusal } from '../buildErrors.js'
import type { ThemeValue } from '../themeFile.js'
import type { SettingTarget } from '../themePieces.js'
import {
	TOKEN_ONLY_WRITERS,
	cssOfTokenRead,
	propertyOfTokenRead,
	readsColourTriplet,
} from './themeTokensCss.js'
import { type ReadWriters, cssOfThemeValue } from './themeValueCss.js'

type Piece = Exclude<ThemeValue, readonly unknown[]>

/** A theme that's on, as its parts are named and its reads found. */
export interface PartsTheme {
	id: string
	name: string
	class: string
	parent: string | null
}

/** A value as CSS: its text, what its shape must also declare (the formula parts and steps it
 * reads, in order), and the steps it names, to register once it's kept. */
export interface WrittenValue {
	css: string
	declarations: [string, string][]
	steps: string[]
}

interface KnownPart {
	cssName: string
	name: string
	passesDown: boolean
	workedOut: boolean
	// The theme that declares it, whose reads its default and formula make.
	theme: PartsTheme
	// Its default or formula: to write, then written or refused.
	defaultOrFormula?:
		| { state: 'toWrite'; value: ThemeValue }
		| { state: 'writing' }
		| { state: 'written'; written: WrittenValue }
		| { state: 'refused'; why: BuildRefusal }
}

const THEME_WIDE = '--theme-wide'

// A read of a part, as a refusal names it.
const readsPart = (whose: 'own' | 'parent', name: string) =>
	`It reads ${whose === 'own' ? 'its' : "its parent's"} part ${name}`

export const partCssName = (theme: PartsTheme, name: string) => `--sfp-${theme.class}_${name}`

export class ThemePartsCss {
	readonly #themes = new Map<string, PartsTheme>()
	readonly #parts = new Map<string, KnownPart>()
	// Parts left out, by their custom property: a formula part whose formula is refused, with why.
	readonly #leftOut = new Map<string, BuildRefusal | undefined>()
	// The parts whose default or formula is being written, the innermost last.
	readonly #settling: KnownPart[] = []
	// Parts a kept theme-wide value is given, by their custom property.
	readonly #themeWide = new Set<string>()
	readonly #steps = new Set<string>()

	// ─── Filled by the pass ──────────────────────────────────────────────

	addTheme(theme: PartsTheme): void {
		this.#themes.set(theme.id, theme)
	}

	addPart(
		theme: PartsTheme,
		part: { name: string; passesDown: boolean; workedOut: boolean },
		defaultOrFormula: ThemeValue | undefined,
	): void {
		const cssName = partCssName(theme, part.name)
		this.#parts.set(cssName, {
			cssName,
			...part,
			theme,
			...(defaultOrFormula === undefined
				? {}
				: { defaultOrFormula: { state: 'toWrite', value: defaultOrFormula } }),
		})
	}

	// A part the theme declares that's left out, so a read of it says so.
	leaveOut(theme: PartsTheme, name: string): void {
		this.#leftOut.set(partCssName(theme, name), undefined)
	}

	// A child's value for one of its parent's parts, for the whole theme: written where the theme
	// starts, reading only tokens (T-185's limits). Once written, reads of the part fall back to it.
	addThemeWide(theme: PartsTheme, name: string, value: ThemeValue): [string, string] {
		const { cssName } = this.#find(theme, 'parent', name)
		const css = cssOfThemeValue(value, TOKEN_ONLY_WRITERS)
		this.#themeWide.add(cssName)
		return [`${cssName}${THEME_WIDE}`, css]
	}

	/** Writes a part's default or formula, if it has one and it isn't written yet: undefined, or
	 * why it can't be, whichever piece settled it first. A default refused leaves the part without
	 * one; a formula refused takes the part out, so what reads it is refused in turn. */
	writeDefaultOrFormula(theme: PartsTheme, name: string): BuildRefusal | undefined {
		const cssName = partCssName(theme, name)
		const known = this.#parts.get(cssName)
		if (!known) return this.#leftOut.get(cssName)
		try {
			this.#settle(known)
		} catch (error) {
			if (!(error instanceof BuildRefusal)) throw error
		}
		return known.defaultOrFormula?.state === 'refused' ? known.defaultOrFormula.why : undefined
	}

	/** Registers the steps a kept piece named, in the order it named them. */
	keep(steps: readonly string[]): void {
		for (const step of steps) this.#steps.add(step)
	}

	// ─── Writing ─────────────────────────────────────────────────────────

	// The custom property of a part a setting of `theme` sets.
	partName(theme: PartsTheme, { whose, name }: Extract<SettingTarget, { kind: 'part' }>): string {
		return this.#find(theme, whose, name).cssName
	}

	// A setting's value: `theme` is the setting's theme. A part cleared (`null`) is `initial`.
	writeValue(theme: PartsTheme, target: SettingTarget, value: ThemeValue | null): WrittenValue {
		if (value === null) return { css: 'initial', declarations: [], steps: [] }
		return this.#writeAlone(theme, value, this.#stepPrefix(theme, target))
	}

	#writeAlone(theme: PartsTheme, value: ThemeValue, prefix: (n: number) => string): WrittenValue {
		const out: Writing = { declarations: new Map(), steps: [] }
		const css = this.#write(theme, value, stepNamer(prefix), out)
		return { css, declarations: [...out.declarations], steps: out.steps }
	}

	#stepPrefix(theme: PartsTheme, target: SettingTarget): (n: number) => string {
		if (target.kind === 'part') {
			const { cssName } = this.#find(theme, target.whose, target.name)
			return (n) => `${cssName}--${n}`
		}
		const what = target.kind === 'specPart' ? target.name.replace(/^--/, '') : target.name
		return (n) => `--sfp-${theme.class}--${what}-${n}`
	}

	#find(theme: PartsTheme, whose: 'own' | 'parent', name: string): KnownPart {
		const owner = whose === 'own' ? theme : this.#parentOf(theme)
		const cssName = partCssName(owner, name)
		const known = this.#parts.get(cssName)
		if (!known)
			throw new BuildRefusal(
				`${readsPart(whose, name)}, which ${this.#leftOut.has(cssName) ? 'is left out' : `${owner.name} hasn't`}`,
			)
		return known
	}

	#parentOf(theme: PartsTheme): PartsTheme {
		const parent = theme.parent === null ? undefined : this.#themes.get(theme.parent)
		if (!parent) throw new BuildRefusal("It reads a parent's part, but its parent isn't on")
		return parent
	}

	// A part's default or formula written once, what it reads first. One being written is marked,
	// so one that reads itself, directly or through others, is refused rather than written for ever
	// (#read).
	#settle(known: KnownPart): void {
		const given = known.defaultOrFormula
		if (given?.state !== 'toWrite') return
		known.defaultOrFormula = { state: 'writing' }
		this.#settling.push(known)
		try {
			const written = this.#writeAlone(known.theme, given.value, (n) =>
				known.workedOut ? `${known.cssName}--${n}` : `${known.cssName}--default-${n}`,
			)
			known.defaultOrFormula = { state: 'written', written }
		} catch (error) {
			if (!(error instanceof BuildRefusal)) throw error
			known.defaultOrFormula = { state: 'refused', why: error }
			// A formula part can't be written without its formula.
			if (known.workedOut) {
				this.#parts.delete(known.cssName)
				this.#leftOut.set(known.cssName, error)
			}
			throw error
		} finally {
			this.#settling.pop()
		}
	}

	#write(theme: PartsTheme, value: ThemeValue, nextStep: () => string, out: Writing): string {
		const readWith = (piece: Piece, orElse?: string) => this.#read(theme, piece, orElse, out)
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
				if (last === undefined) throw new BuildRefusal('"First that\'s set" has no choices')
				// Named in the order the steps appear, so written first to last.
				const named = flat.slice(0, -1).map((choice) => {
					if (isPlainRead(choice)) return { read: choice }
					const step = nextStep()
					out.steps.push(step)
					out.declarations.set(step, this.#write(theme, choice, nextStep, out))
					return { step }
				})
				let css = this.#write(theme, last, nextStep, out)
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
	#read(theme: PartsTheme, piece: Piece, orElse: string | undefined, out: Writing): string {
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
		const known = this.#find(theme, whose, name)
		if (known.defaultOrFormula?.state === 'writing') {
			// The loop: the part read, through the parts it reads, back to the one being written.
			const between = this.#settling.slice(this.#settling.indexOf(known) + 1, -1)
			throw new BuildRefusal(
				known === this.#settling.at(-1)
					? 'It reads itself'
					: `${readsPart(whose, name)}, which ${between.map((part) => `reads ${part.name}, which `).join('')}reads it back`,
			)
		}
		try {
			this.#settle(known)
		} catch (error) {
			// A default that can't be written leaves its part without one; a formula, the part out,
			// which the next line finds.
			if (!(error instanceof BuildRefusal)) throw error
		}
		const { cssName } = this.#find(theme, whose, name)
		const set =
			known.defaultOrFormula?.state === 'written' ? known.defaultOrFormula.written : undefined
		if (known.workedOut && set) {
			replay(set, out, cssName)
			return withElse(cssName, orElse)
		}
		const ownDefault = known.workedOut || set === undefined ? orElse : set.css
		if (!known.workedOut && set) replay(set, out)
		const fallback = this.#themeWide.has(cssName)
			? withElse(`${cssName}${THEME_WIDE}`, ownDefault)
			: ownDefault
		return withElse(cssName, fallback)
	}

	// ─── What the stylesheet writes of them ──────────────────────────────

	// Every part of the enabled themes, and every step of a piece kept, registered once, outside
	// layers and scopes: registering is what stops a part that doesn't pass down reaching the boxes
	// inside, and its starting value is unset. So it's written after every value.
	registrations(): string {
		const registered = [
			...[...this.#parts.values()].map(({ cssName, passesDown }) => ({
				cssName,
				passesDown,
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
			.filter(({ passesDown }) => passesDown)
			.map(({ cssName }) => cssName)
	}

	// The parts that don't pass down.
	keptByTheirBox(): string[] {
		return [...this.#parts.values()]
			.filter(({ passesDown }) => !passesDown)
			.map(({ cssName }) => cssName)
	}
}

// What one value's writing gathers: what its shape must also declare, in order, and the steps it
// names, in the order they're named.
interface Writing {
	declarations: Map<string, string>
	steps: string[]
}

// A default or formula written once, put into a value that reads it: what it declares, the first
// time, and its steps; a formula is declared on the shape itself, after what it reads.
function replay(set: WrittenValue, out: Writing, formulaOf?: string) {
	if (formulaOf !== undefined && out.declarations.has(formulaOf)) return
	for (const [name, css] of set.declarations)
		if (!out.declarations.has(name)) out.declarations.set(name, css)
	out.steps.push(...set.steps)
	if (formulaOf !== undefined) out.declarations.set(formulaOf, set.css)
}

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
