// Whether a theme's value fits what it's set for, by CSS's own definitions (T-216's Values; T-180):
// css-tree matches it against the property's grammar, or against the type of the part, spec part
// or token it's set for. css-tree matches no value holding `var()`, so the value is written by the
// build's own writer with each read as a sample of its type (valueSamples.ts), and nothing is parsed
// back. A read's type is its part's declared one, its spec part's or its token kind's, from the
// design system. Each decision a value holds, a read's top-level alternative or a "first that's set"
// choice, is varied one at a time, the others at their first, and a varied choice's own decisions
// in turn inside it. A build makes one of these, so each distinct target and sampled value is
// matched once a build.
import { lexer } from '@eslint/css-tree'
import { SPEC_PART_TYPES } from '@sitefreq/design-system/themeProperties'
import {
	COMPOSITE_PART_TYPES,
	TOKEN_KIND_TYPES,
	type TokenKind,
	findToken,
} from '@sitefreq/design-system/tokens'
import type { PartsTheme } from './css/themePartsCss.js'
import {
	type ReadWriters,
	type TokenRead,
	cssOfThemeValue,
	cssOfTokenValue,
} from './css/themeValueCss.js'
import {
	type ThemeTokenValue,
	type ThemeValue,
	type ValueFinding,
	compositeShapeOf,
	findingIssue,
	tokenValueFindings,
	valueFindings,
} from './themeFile.js'
import { canMatchAgainst, samplesOfType } from './valueSamples.js'

/** What a value is set for: a property, or something holding a type, in words for the warning. */
export type FitTarget = { property: string } | { type: string; words: string }

// A part's declared type, by the theme declaring it and its name.
type PartTypes = (themeId: string, name: string) => string | undefined

const SPEC_PART_TYPE: ReadonlyMap<string, string> = new Map(SPEC_PART_TYPES)
/** What a spec part holds, in CSS's value definition syntax. */
export const specPartType = (name: string) => SPEC_PART_TYPE.get(name)
const hasComposite = (kind: TokenKind): kind is keyof typeof COMPOSITE_PART_TYPES =>
	Object.hasOwn(COMPOSITE_PART_TYPES, kind)
// What a role of a composite token holds; none for a flag.
function roleType(kind: TokenKind, role: string): string | undefined {
	if (!hasComposite(kind)) return undefined
	const types: Readonly<Record<string, string | null>> = COMPOSITE_PART_TYPES[kind]
	return new Map(Object.entries(types)).get(role) ?? undefined
}
// What a token read reads: a role's type, or the token kind's.
function typeOfTokenRead({ token, role }: TokenRead): string | undefined {
	const kind = findToken(token)?.kind
	if (kind === undefined) return undefined
	return role === undefined ? TOKEN_KIND_TYPES[kind] : roleType(kind, role)
}

// A decision met while writing a value: how many ways it goes, and the words for the one taken.
interface Decision {
	ways: number
	says: (way: number) => string
	// The "first that's set" decisions it's inside, by their place in the writing.
	inside: readonly number[]
	isChoice: boolean
}
interface Written {
	css: string
	decisions: Decision[]
}
// A value written with the writers it's given: the build's writer, for a piece of a value.
type Writer = (writers: ReadWriters) => string
// One value being matched against what it's set for: its readings are written and matched in turn.
interface Search {
	theme: PartsTheme
	write: Writer
	key: string
	target: FitTarget
}
type SyntaxDescriptor = ReturnType<typeof lexer.createDescriptor>

// A value holding a name this release hasn't (a unit, colour space, function or composite part):
// css-tree doesn't know it either, so whether it fits can't be told, and the name's own warning says
// what's wrong. One fault, one warning.
const holdsUnknownName = (findings: Iterable<ValueFinding>) =>
	[...findings].some((finding) => findingIssue(finding)?.is === 'hasNot')

// How css-tree's error starts when it stops at its limit of steps.
const GAVE_UP = 'Maximum iteration number exceeded'

const ordinal = (n: number) => {
	const end = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
	return `${n}${end}`
}

export class ValueFit {
	readonly #partTypes: PartTypes
	// Each target and sampled value matched, by both; each type's samples and css-tree descriptor.
	readonly #fits = new Map<string, boolean>()
	readonly #samples = new Map<string, string[] | undefined>()
	readonly #descriptors = new Map<string, SyntaxDescriptor>()

	constructor(partTypes: PartTypes) {
		this.#partTypes = partTypes
	}

	/** Why a value doesn't fit what it's set for, if it doesn't; none if it does or can't be told. */
	ofValue(theme: PartsTheme, value: ThemeValue, target: FitTarget): string | undefined {
		if (holdsUnknownName(valueFindings(value))) return undefined
		return this.#check(theme, (writers) => cssOfThemeValue(value, writers), target, 'Its value')
	}

	/** Why a token's value doesn't fit what its kind holds, each of a composite token's parts
	 * against its own: one cause a part that doesn't. */
	ofToken(theme: PartsTheme, name: string, value: ThemeTokenValue): string[] {
		const kind = findToken(name)?.kind
		if (kind === undefined || holdsUnknownName(tokenValueFindings(value))) return []
		const shape = compositeShapeOf(name)
		const items = Array.isArray(value) ? value : [value]
		const composites = shape ? items.map((item) => shape.safeParse(item)) : []
		if (composites.length > 0 && composites.every(({ success }) => success))
			return composites.flatMap((composite, at) =>
				Object.entries(composite.data ?? {}).flatMap(([role, given]) => {
					const type = roleType(kind, role)
					if (type === undefined || given === undefined || given === true) return []
					const whose = composites.length > 1 ? `Its ${ordinal(at + 1)} one's` : 'Its'
					const cause = this.#check(
						theme,
						(writers) => cssOfThemeValue(given, writers),
						{ type, words: `what a ${kind} token's ${role} holds` },
						`${whose} ${role}`,
					)
					return cause === undefined ? [] : [cause]
				}),
			)
		const cause = this.#check(
			theme,
			(writers) => cssOfTokenValue(value, writers),
			{ type: TOKEN_KIND_TYPES[kind], words: 'what this token holds' },
			'Its value',
		)
		return cause === undefined ? [] : [cause]
	}

	#check(theme: PartsTheme, write: Writer, target: FitTarget, subject: string) {
		const key = 'property' in target ? `property ${target.property}` : `type ${target.type}`
		// A property or type css-tree hasn't: the name's own warning says so.
		if (
			'property' in target
				? !lexer.getProperty(target.property)
				: !canMatchAgainst(target.type)
		)
			return undefined
		const base = this.#written(theme, write, new Map())
		if (!base) return undefined
		const cause = (when?: string) =>
			'property' in target
				? `${subject} doesn't fit ${target.property} by CSS's own definitions${when ?? ''}, so a browser drops it`
				: `${subject} doesn't fit ${target.words} (${target.type}) by CSS's own definitions${when ?? ''}, so a browser drops what reads it`
		const search = { theme, write, key, target }
		// The warning names the reading that doesn't fit, by its choices, which is always true; it
		// never claims a value fits no way, which would need every combination tried.
		if (!this.#matches(key, target, base.css)) {
			const firsts = base.decisions.filter(({ ways }) => ways > 1).map(({ says }) => says(0))
			return cause(firsts.length > 0 ? ` when ${firsts.join(' and ')}` : undefined)
		}
		const when = this.#misfit(search, base, new Map(), undefined, [])
		return when === undefined ? undefined : cause(` when ${when}`)
	}

	// The words for the first variation of a value that doesn't fit, varying each decision not yet
	// varied (inside the last one varied, if any), one at a time.
	#misfit(
		search: Search,
		written: Written,
		taken: ReadonlyMap<number, number>,
		last: number | undefined,
		said: readonly string[],
	): string | undefined {
		const { theme, write, key, target } = search
		for (const [at, decision] of written.decisions.entries()) {
			if (taken.has(at) || (last !== undefined && !decision.inside.includes(last))) continue
			for (let way = 1; way < decision.ways; way++) {
				const next = new Map(taken).set(at, way)
				const varied = this.#written(theme, write, next)
				if (!varied) continue
				const words = [...said, decision.says(way)]
				if (!this.#matches(key, target, varied.css)) return words.join(' and ')
				if (decision.isChoice) {
					const deeper = this.#misfit(search, varied, next, at, words)
					if (deeper !== undefined) return deeper
				}
			}
		}
		return undefined
	}

	// The value written with each read as a sample of its type and each decision as `taken` says
	// (the first way where it says none), with the decisions met; none if a read can't be sampled.
	#written(theme: PartsTheme, write: Writer, taken: ReadonlyMap<number, number>) {
		const decisions: Decision[] = []
		const inside: number[] = []
		let sampled = true
		const decide = (ways: number, says: (way: number) => string, isChoice: boolean) => {
			const at = decisions.length
			decisions.push({ ways, says, inside: [...inside], isChoice })
			return { at, way: taken.get(at) ?? 0 }
		}
		const read = (type: string | undefined, whose: string) => {
			const samples = type === undefined ? undefined : this.#samplesOf(type)
			if (!samples) {
				sampled = false
				return ''
			}
			const { way } = decide(samples.length, (at) => `${whose} is ${samples[at]}`, false)
			return samples[way] ?? ''
		}
		const parentId = theme.parent
		const writers: ReadWriters = {
			token: (given) =>
				read(
					typeOfTokenRead(given),
					given.role === undefined ? given.token : `${given.token}'s ${given.role}`,
				),
			part: (name) => read(this.#partTypes(theme.id, name), `its part ${name}`),
			parentPart: (name) =>
				read(
					parentId === null ? undefined : this.#partTypes(parentId, name),
					`its parent's part ${name}`,
				),
			specPart: (name) => read(specPartType(name), `the spec part ${name}`),
			codeColor: (meaning) => read('<color>', `the code colours' ${meaning}`),
			firstSet: (choices) => {
				const { at, way } = decide(
					choices.length,
					(chosen) => `"first that's set" gives its ${ordinal(chosen + 1)} choice`,
					true,
				)
				const chosen = choices[way]
				if (chosen === undefined) return ''
				inside.push(at)
				try {
					return cssOfThemeValue(chosen, writers)
				} finally {
					inside.pop()
				}
			},
		}
		const css = write(writers)
		return sampled ? { css, decisions } : undefined
	}

	#samplesOf(type: string): string[] | undefined {
		if (!this.#samples.has(type)) this.#samples.set(type, samplesOfType(type))
		return this.#samples.get(type)
	}

	#matches(key: string, target: FitTarget, css: string): boolean {
		const at = `${key}\n${css}`
		const known = this.#fits.get(at)
		if (known !== undefined) return known
		const { matched, error } =
			'property' in target
				? lexer.matchProperty(target.property, css)
				: lexer.match(this.#descriptorOf(target.type), css)
		// A match css-tree gives up on, after its limit of steps, isn't a misfit: it can't be told.
		const fits = matched !== null || (error?.message.startsWith(GAVE_UP) ?? false)
		this.#fits.set(at, fits)
		return fits
	}

	#descriptorOf(type: string): SyntaxDescriptor {
		const known = this.#descriptors.get(type)
		if (known) return known
		const made = lexer.createDescriptor(type, 'Type', type, null)
		this.#descriptors.set(type, made)
		return made
	}
}
