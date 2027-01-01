// The one way the stylesheet is built: every caller (an admin's browser after an update, the seed
// command, the tests' setup, the preview) builds through buildStylesheet, from the design's rows,
// and an install's check through the same pass (stylesheetPass), which gives every finding.
// Plain code, with no database, so an admin's browser runs it to rebuild the stylesheet after an
// update (`@sitefreq/api/stylesheetBuilder`, a file of its own that only admins load) as the server
// or a command could (T-201's "Where it runs is the caller's choice").
//
// It keeps what it can still write and warns about the rest, as a browser reads CSS (T-206): each
// piece of each theme that's on is checked on its own and written once, in one pass, in the order
// pieces depend on each other, and one that can't be written is left out as the pass goes, so a
// piece left out because another was is found in the same pass. The order is by stage across every
// theme that's on, in the list's order within a stage, as a parent's rules fall back to its
// children's theme-wide values: the themes' records, tokens, parts, children's theme-wide values,
// part defaults and formulas, made properties' formulas, rules. What a piece uses that this release
// hasn't is kept or left out by its kind (OUTCOME_OF_A_NAME_THE_RELEASE_HASNT); what would load
// from elsewhere is never written. The builder's own refusal (BuildRefusal) leaves out exactly the
// piece that failed; the only stops are BuildStop's; anything else thrown is a bug.
//
// A piece is reported once its fate is known: kept, with each of its issues; left out, with only
// why it went, as its other issues show once it's back (the theme file's check lists them all).
import { TOKENS_IN_FULL, TOKEN_DEFAULTS } from '@sitefreq/design-system/tokens'
import semver from 'semver'
import type { CollapseThreshold } from '../schemas/layout.js'
import { PLATFORM_VERSION } from '../version.js'
import { BuildRefusal, BuildStop } from './buildErrors.js'
import { type Finding, type Severity, type StoredWarnings, warningsOf } from './buildWarnings.js'
import { CLASS_AND_PART_NAME } from './classAndPartName.js'
import { byCodeUnit } from './codeUnits.js'
import { USUAL_CODE_COLOURS, codeColoursOf } from './css/codeColours.js'
import { type PartsTheme, ThemePartsCss, type WrittenValue } from './css/themePartsCss.js'
import { type ShapeCss, placeOfRule } from './css/themeShapesCss.js'
import { byTokenName, whyNotOneShadow, writeToken } from './css/themeTokensCss.js'
import type { ModeThemes } from './enabledList.js'
import {
	CLASS_FACTS,
	type KeptTheme,
	componentBlocksSelector,
	emitStylesheet,
} from './generateCss.js'
import { type MadeAndPlainClashes, madeAndPlainClashes, propertiesMeet } from './madeOrPlain.js'
import {
	SAME_ELEMENTS,
	defaultOrFormulaWords,
	madePropertyWords,
	partWords,
	ruleMakesWords,
	ruleSettingWords,
	settingWords,
	themeWideWords,
	tokenWords,
} from './pieceWords.js'
import { outOfPlace } from './propertyPlaces.js'
import type { PublishedThemes } from './publishedThemes.js'
import { type NameKind, OUTCOME_OF_A_NAME_THE_RELEASE_HASNT, nameIssue } from './releaseNames.js'
import { ruleLabel } from './shapeKey.js'
import type { StoredValueRead } from './storedValue.js'
import { tooLargeToStore } from './stylesheetLimit.js'
import {
	type ReleaseIssue,
	THEME_NAME_SHAPES,
	type ThemeValue,
	type ValueFinding,
	findingIssue,
	madeOnSitefreq,
	partTypeIssues,
	themeTokenValue,
	tokenValueFindings,
	valueFindings,
} from './themeFile.js'
import {
	type PartPiece,
	type RulePiece,
	type SettingTarget,
	type ThemePieces,
	themePieces,
} from './themePieces.js'
import type { ThemeRows } from './themeRows.js'
import { type EnabledToken, enabledTokensOf } from './themeTokens.js'
import { type TokensAround, tokensAround, whyTokensLoop } from './tokenLoops.js'
import { type FitTarget, ValueFit, specPartType } from './valueFit.js'

// What a caller catches: the build's stops.
export { BuildStop } from './buildErrors.js'
export type { PublishedThemes } from './publishedThemes.js'

/** What the stylesheet is built from: the releases that are on in order, their rows, the widths. */
export interface StylesheetBuildInput {
	releaseIds: string[]
	/** The light and the dark theme among them. */
	modes: ModeThemes
	themeRows: ThemeRows
	collapseThresholds: readonly Pick<CollapseThreshold, 'name' | 'value'>[]
}

/** The stylesheet, and the token list, what it says about themes and the warnings stored with it. */
export interface BuiltStylesheet {
	css: string
	enabledTokens: EnabledToken[]
	publishedThemes: PublishedThemes
	warnings: StoredWarnings
}

// ─── A piece's issues ────────────────────────────────────────────────────

// What one thing about a piece does to it: kept as stored with a warning, kept with a deprecated
// name, the piece left out, or never written. One it's kept with says its severity, as the effect
// doesn't settle it (buildWarnings.ts).
type Issue =
	| { effect: 'keep'; severity: Severity; cause: string }
	| { effect: 'deprecated' | 'leaveOut' | 'neverWrite'; cause: string }

const goes = (issues: readonly Issue[]) =>
	issues.some(({ effect }) => effect === 'leaveOut' || effect === 'neverWrite')

// What this release's issue does to the piece holding it. A name it hasn't may be one an older
// release had, so it's no fault of the theme's (T-206).
function issueOf(found: ReleaseIssue): Issue {
	const cause = found.message
	switch (found.is) {
		case 'loadsFromElsewhere':
			return { effect: 'neverWrite', cause }
		case 'deprecated':
			return { effect: 'deprecated', cause }
		case 'hasNot':
			return OUTCOME_OF_A_NAME_THE_RELEASE_HASNT[found.kind] === 'leftOut'
				? { effect: 'leaveOut', cause }
				: { effect: 'keep', severity: 'warning', cause }
		case 'numbersOnly':
		case 'notCssType':
			return { effect: 'keep', severity: 'error', cause }
	}
}

// What's broken about a piece Sitefreq can still write, so it's kept (T-206): a property set where
// a theme may not set it, made from parts and set plainly on one target, or a value that doesn't
// fit what it's set for.
const brokenButKept = (causes: readonly (string | undefined)[]): Issue[] =>
	causes.flatMap((cause) =>
		cause === undefined ? [] : [{ effect: 'keep', severity: 'error', cause }],
	)

// The issues of the names a piece uses of one kind.
const nameIssues = (kind: NameKind, names: readonly string[]): Issue[] =>
	names.flatMap((name) => {
		const found = nameIssue(kind, name)
		return found ? [issueOf(found)] : []
	})

// A stored value read back: its issues (why it can't be read, or what its walk finds), its value if
// it can be read, and what the walk found.
function valueRead<V>(
	read: StoredValueRead<V>,
	walk: (value: V) => Iterable<ValueFinding>,
): { issues: Issue[]; value: V | undefined; found: ValueFinding[] } {
	if ('fault' in read)
		return { issues: [{ effect: 'leaveOut', cause: read.fault }], value: undefined, found: [] }
	const found = [...walk(read.value)]
	return {
		issues: found.flatMap((finding) => {
			const issue = findingIssue(finding)
			return issue ? [issueOf(issue)] : []
		}),
		value: read.value,
		found,
	}
}

// ─── The pass ────────────────────────────────────────────────────────────

interface ThemeOn {
	pieces: ThemePieces
	theme: PartsTheme
}

// A part, by its theme and name, or a made property, by the theme whose formula rules join: what a
// warning about one counts the rules reading of.
const partKey = (themeId: string, name: string) => JSON.stringify(['part', themeId, name])
const madeKey = (themeId: string, property: string) => JSON.stringify(['made', themeId, property])

// The part a read in a theme's value names, by its key.
const readKeys = (theme: PartsTheme, found: readonly ValueFinding[]): string[] =>
	found.flatMap((finding) => {
		if (finding.found !== 'partRead') return []
		const owner = finding.whose === 'own' ? theme.id : theme.parent
		return owner === null ? [] : [partKey(owner, finding.name)]
	})

// A part whose fate waits on its default or formula being written.
interface WaitingPart {
	themeOn: ThemeOn
	part: PartPiece
	// How its warnings name the part, and its default or formula.
	piece: string
	setPiece: string
	// A formula part's own issues, reported once its formula is written.
	partIssues: Issue[]
	setIssues: Issue[]
	key: string
	// Its default or formula.
	given: ThemeValue | undefined
}

// The defaults a build fills the main theme's tokens from: the spec's, unless a test gives its own.
interface BuildOptions {
	tokenDefaults?: Readonly<Partial<Record<string, unknown>>>
}

/** The stylesheet and what's stored with it, its warnings a bounded summary of the findings. */
export function buildStylesheet(
	input: StylesheetBuildInput,
	options: BuildOptions = {},
): BuiltStylesheet {
	const { css, enabledTokens, publishedThemes, findings } = stylesheetPass(input, options)
	return { css, enabledTokens, publishedThemes, warnings: warningsOf(findings) }
}

/** The pass a stylesheet is built by: what it wrote, and everything it found. */
export function stylesheetPass(
	input: StylesheetBuildInput,
	{ tokenDefaults = TOKEN_DEFAULTS }: BuildOptions = {},
): Omit<BuiltStylesheet, 'warnings'> & { findings: Finding[] } {
	const findings: Finding[] = []
	// The parts and made properties each rule reads directly, what each part's default or formula
	// and each made property's formula reads, by key, and the findings that count them.
	const ruleReads = new Map<RulePiece, Set<string>>()
	const readsOf = new Map<string, string[]>()
	const counted: { finding: Finding; key: string }[] = []
	// Reports a piece once its fate is known: kept, each of its issues; left out or never
	// written, only why it went.
	const report = (
		theme: { id: string; name: string },
		piece: string,
		issues: readonly Issue[],
		kept: boolean,
		readKey?: string,
	) => {
		for (const issue of issues) {
			const finding = findingOf(theme, piece, issue, kept)
			if (finding === undefined) continue
			findings.push(finding)
			if (readKey !== undefined) counted.push({ finding, key: readKey })
		}
	}
	// Writes a piece, or leaves it out if it can't be written.
	const attempt = <T>(issues: Issue[], write: () => T): T | undefined => {
		if (goes(issues)) return undefined
		try {
			return write()
		} catch (error) {
			if (!(error instanceof BuildRefusal)) throw error
			issues.push({ effect: 'leaveOut', cause: error.message })
			return undefined
		}
	}

	const partsCss = new ThemePartsCss()
	const on = themesOn(themePieces(input.themeRows, input.releaseIds), partsCss, findings)
	// The parts of the themes that are on, as declared: their types, for whether each value fits what
	// it's set for, and whether each is a formula part.
	const partsByKey = new Map(
		on.flatMap(({ pieces, theme }) =>
			pieces.parts.map((part) => [partKey(theme.id, part.name), part] as const),
		),
	)
	const partOf = (theme: PartsTheme, whose: 'own' | 'parent', name: string) => {
		const owner = whose === 'own' ? theme.id : theme.parent
		return owner === null ? undefined : partsByKey.get(partKey(owner, name))
	}
	const fit = new ValueFit((themeId, name) => partsByKey.get(partKey(themeId, name))?.type)
	const parentPartType = (theme: PartsTheme, name: string) => partOf(theme, 'parent', name)?.type

	// Tokens, and the names each theme's written values are for. All of a theme's are written before
	// any is reported, as they may read each other in a loop, or through what's set around them: the
	// main theme's tokens, its parents', the nearest last, and for the main theme the defaults.
	const tokensSet = on.map(() => new Set<string>())
	const setOn = new Map<string, TokensAround>()
	// The spec's own defaults: one that can't be written is a bug, as its tests show.
	const defaults = Object.entries(tokenDefaults).flatMap(([name, given]) =>
		given === undefined ? [] : [writeToken(name, themeTokenValue.parse(given))],
	)
	const tokens = on.map((themeOn, at) => {
		const { pieces, theme } = themeOn
		const read = pieces.tokens.map((token) => {
			const { issues, value } = valueRead(token.value, tokenValueFindings)
			issues.unshift(...nameIssues('token', [token.name]))
			const written = attempt(issues, () =>
				value === undefined ? undefined : writeToken(token.name, value),
			)
			return { name: token.name, issues, value, written }
		})
		const [main] = on
		const above = [...themesUp(themeOn, on)].slice(1).reverse()
		const around: TokensAround = new Map(
			themeOn === main
				? tokensAround(defaults, 'by default')
				: [...(main ? [main] : []), ...above].flatMap((other) => [
						...(setOn.get(other.theme.id) ?? []),
					]),
		)
		const loops = whyTokensLoop(
			read.flatMap(({ written }) => written ?? []),
			around,
		)
		const kept = read.flatMap(({ name, issues, value, written }) => {
			const loop = loops.get(name)
			const stays = loop === undefined ? written : undefined
			if (loop !== undefined) issues.push({ effect: 'leaveOut', cause: loop })
			// One fault, one warning: whether each piece fits is asked of a value that is a shadow.
			if (stays && value !== undefined) {
				const notOne = whyNotOneShadow(name, value)
				issues.push(...brokenButKept(notOne ? [notOne] : fit.ofToken(theme, name, value)))
			}
			report(theme, tokenWords(name), issues, stays !== undefined)
			return stays ?? []
		})
		for (const { name } of kept) tokensSet[at]?.add(name)
		// Defaults fill the main theme's tokens it doesn't set or whose value is left out, so each
		// token's classes exist and the editor offers them. Never into the theme itself.
		const filled =
			themeOn === main ? defaults.filter(({ name }) => !tokensSet[at]?.has(name)) : []
		setOn.set(
			theme.id,
			new Map([
				...tokensAround(filled, 'by default'),
				...tokensAround(kept, `in ${theme.name}`),
			]),
		)
		return [...kept, ...filled]
			.flatMap(({ declarations }) => declarations)
			.toSorted(byTokenName)
	})
	const mainSet = tokensSet[0]
	// A main theme sets every token with no default (T-206), or the classes made from that token are
	// missing: advice, as nothing is left out of what it set (T-215).
	const [main] = on
	if (main && mainSet) {
		const unset = TOKENS_IN_FULL.flatMap(({ name }) =>
			mainSet.has(name) || tokenDefaults[name] !== undefined ? [] : [name],
		)
		if (unset.length > 0)
			findings.push({
				themeId: main.theme.id,
				theme: main.theme.name,
				piece: 'the theme',
				outcome: 'advice',
				severity: 'error',
				cause: `As the main theme, it sets no value for ${namedAndCounted(unset)}, with no default, so what reads ${unset.length === 1 ? 'it' : 'them'} has no value, and any class made from ${unset.length === 1 ? 'it' : 'them'} is missing`,
			})
	}
	const enabledTokens = enabledTokensOf(tokens)

	// Parts, each with its default or formula if that can be written. A part's fate is known here,
	// unless it's a formula part whose formula is still to be written; a default's, once written.
	const waiting: WaitingPart[] = []
	for (const themeOn of on)
		for (const part of themeOn.pieces.parts) {
			const { theme } = themeOn
			const piece = partWords(part.name)
			const setPiece = defaultOrFormulaWords(part.name, part.workedOut)
			const key = partKey(theme.id, part.name)
			const issues: Issue[] = []
			if (!CLASS_AND_PART_NAME.test(part.name))
				issues.push({
					effect: 'leaveOut',
					cause: "Its name isn't lower case words joined by hyphens",
				})
			issues.push(...partTypeIssues(part.type).map(issueOf))
			const set = part.defaultOrFormula && valueRead(part.defaultOrFormula, valueFindings)
			readsOf.set(key, readKeys(theme, set?.found ?? []))
			const setGoes = set !== undefined && goes(set.issues)
			if (goes(issues)) {
				partsCss.leaveOut(theme, part.name)
				report(theme, piece, issues, false, key)
				continue
			}
			if (part.workedOut && set && setGoes) {
				partsCss.leaveOut(theme, part.name)
				report(theme, setPiece, takesThePart(set.issues), false, key)
				continue
			}
			const toWrite = set !== undefined && !setGoes ? set : undefined
			partsCss.addPart(theme, part, toWrite?.value)
			if (!part.workedOut || !toWrite) report(theme, piece, issues, true, key)
			if (set && setGoes) report(theme, setPiece, set.issues, false, key)
			if (toWrite)
				waiting.push({
					themeOn,
					part,
					piece,
					setPiece,
					partIssues: part.workedOut ? issues : [],
					setIssues: toWrite.issues,
					key,
					given: toWrite.value,
				})
		}

	// Children's values for their parents' parts, for the whole theme.
	const themeWide = on.map(({ pieces, theme }) => {
		const declared: [string, string][] = []
		for (const given of pieces.themeWide) {
			const { issues, value } = valueRead(given.value, valueFindings)
			// Nothing would read it: a formula part is worked out on each element reading it, and
			// a value for the whole theme is written where the theme starts (T-185).
			if (partOf(theme, 'parent', given.part)?.workedOut)
				issues.unshift({
					effect: 'leaveOut',
					cause: "It's a formula part, worked out from its formula on each element that reads it, so it takes no value for the whole theme",
				})
			const written = attempt(issues, () =>
				value === undefined ? undefined : partsCss.addThemeWide(theme, given.part, value),
			)
			if (written) declared.push(written)
			const type = parentPartType(theme, given.part)
			if (written && value !== undefined && type !== undefined)
				issues.push(
					...brokenButKept([
						fit.ofValue(theme, value, {
							type,
							words: `its parent's part ${given.part}'s type`,
						}),
					]),
				)
			report(theme, themeWideWords(given.part), issues, written !== undefined)
		}
		return declared
	})

	// Part defaults and formulas, each written once, what it reads first, whichever piece reads it
	// first; then each is reported, with a formula part's own issues.
	for (const { themeOn, part, piece, setPiece, partIssues, setIssues, key, given } of waiting) {
		const { theme } = themeOn
		const why = partsCss.writeDefaultOrFormula(theme, part.name)
		if (why) {
			const refused: Issue[] = [{ effect: 'leaveOut', cause: why.message }]
			report(theme, setPiece, part.workedOut ? takesThePart(refused) : refused, false, key)
			continue
		}
		if (given !== undefined)
			setIssues.push(
				...brokenButKept([
					fit.ofValue(theme, given, { type: part.type, words: "the part's type" }),
				]),
			)
		if (part.workedOut) report(theme, piece, partIssues, true, key)
		report(theme, setPiece, setIssues, true, key)
	}

	// Made properties' formulas, each written once. A property is made in one place, which a theme's
	// rules and its children's join, and a made property has rules joining it (T-185): a formula
	// that breaks either is still written, so it's kept with a warning.
	const joined = new Set(
		on.flatMap((themeOn) =>
			themeOn.pieces.rules.flatMap((rule) =>
				rule.makes.flatMap((property) => {
					const maker = makerOf(themeOn, property, on)
					return maker ? [madeKey(maker.id, property)] : []
				}),
			),
		),
	)
	const madeBy = new Map<string, Map<string, WrittenValue>>()
	for (const { pieces, theme } of on) {
		const made = new Map<string, WrittenValue>()
		madeBy.set(theme.id, made)
		const parentOn = on.find((themeOn) => themeOn.theme.id === theme.parent)
		for (const given of pieces.madeProperties) {
			const key = madeKey(theme.id, given.property)
			const { issues, value, found } = valueRead(given.value, valueFindings)
			readsOf.set(key, readKeys(theme, found))
			issues.unshift(...nameIssues('property', [given.property]))
			const above = parentOn && makerMeeting(parentOn, given.property, on)
			if (above)
				issues.push({
					effect: 'keep',
					severity: 'error',
					cause: `${above.theme.name}, a theme it's built on, makes ${above.property} too${above.why}, and a property is made from parts in one place, as one formula hides the other: set ${above.theme.name}'s parts that make it instead`,
				})
			if (!joined.has(key))
				issues.push({
					effect: 'keep',
					severity: 'warning',
					cause: `No rule of this theme, or of a theme built on it that's on, makes ${given.property} with this formula, so it styles nothing`,
				})
			const written = attempt(issues, () =>
				value === undefined
					? undefined
					: partsCss.writeValue(theme, { kind: 'property', name: given.property }, value),
			)
			if (written) made.set(given.property, written)
			if (written && value !== undefined)
				issues.push(
					...brokenButKept([fit.ofValue(theme, value, { property: given.property })]),
				)
			report(theme, madePropertyWords(given.property), issues, written !== undefined, key)
		}
	}

	// The scheme each names for its code. The first, the main theme, always has one, as every other
	// theme's area starts from it.
	const codeColours = on.map(({ pieces: { record }, theme }, at) => {
		const usual = at === 0 ? USUAL_CODE_COLOURS : []
		if (record.codeColors === null) return usual
		const colours = codeColoursOf(record.codeColors)
		report(
			theme,
			'its code colours',
			nameIssues('codeScheme', [record.codeColors]),
			colours !== undefined,
		)
		return colours ?? usual
	})

	// Rules.
	const rewriteForComponentBlocks = componentBlocksSelector(input.collapseThresholds)
	const clashes = madeAndPlainClashes(
		on.map(({ pieces, theme }) => ({ ...theme, rules: pieces.rules })),
	)
	const shapes = on.map((themeOn) => {
		const kept: ShapeCss[] = []
		const selectors = new Set<string>()
		for (const rule of themeOn.pieces.rules) {
			const reads = new Set<string>()
			ruleReads.set(rule, reads)
			const shape = ruleShape(themeOn, rule, {
				partsCss,
				madeBy,
				on,
				selectors,
				rewriteForComponentBlocks,
				clashes,
				report,
				attempt,
				reads: (key) => reads.add(key),
				partOf,
				fitOf: (theme, value, target) => {
					const type =
						target.kind === 'property'
							? undefined
							: target.kind === 'specPart'
								? specPartType(target.name)
								: partOf(theme, target.whose, target.name)?.type
					const of: FitTarget | undefined =
						target.kind === 'property'
							? { property: target.name }
							: type === undefined
								? undefined
								: {
										type,
										words: `${target.kind === 'specPart' ? 'the' : 'its'} ${settingWords(target)}'s type`,
									}
					return of && fit.ofValue(theme, value, of)
				},
			})
			if (shape) {
				kept.push(shape)
				selectors.add(shape.selector)
			}
		}
		return kept
	})

	const themes = on.map(({ theme, pieces: { record } }) => ({
		id: theme.id,
		class: theme.class,
		colorScheme: record.colorScheme,
	}))
	const publishedThemes = publishedThemesOf(themes, input.modes)
	const css = emitStylesheet({
		themes,
		publishedThemes,
		tokens,
		themeWide,
		codeColours,
		shapes,
		registrations: partsCss.registrations(),
		passedDown: partsCss.passedDown(),
		keptByTheirBox: partsCss.keptByTheirBox(),
		enabledTokens,
		collapseThresholds: input.collapseThresholds,
	})
	const tooLarge = tooLargeToStore(css)
	if (tooLarge !== undefined)
		throw new BuildStop('tooLarge', `${tooLarge}: turn some themes off, then build it again`)
	const readers = rulesReading(readsOf, ruleReads)
	for (const { finding, key } of counted) finding.readBy = readers.get(key) ?? 0
	return { css, enabledTokens, publishedThemes, findings }
}

// What an issue makes of a piece whose fate is known; none for one the piece's fate leaves out.
function findingOf(
	theme: { id: string; name: string },
	piece: string,
	issue: Issue,
	kept: boolean,
): Finding | undefined {
	const of = { themeId: theme.id, theme: theme.name, piece, cause: issue.cause }
	switch (issue.effect) {
		case 'keep':
			return kept ? { ...of, outcome: 'kept', severity: issue.severity } : undefined
		case 'deprecated':
			return kept ? { ...of, outcome: 'deprecated' } : undefined
		case 'leaveOut':
			return kept ? undefined : { ...of, outcome: 'leftOut' }
		case 'neverWrite':
			return kept ? undefined : { ...of, outcome: 'neverWritten' }
	}
}

// A formula part's formula left out: the part goes with it.
const takesThePart = (issues: readonly Issue[]): Issue[] =>
	issues.map((issue) => ({ ...issue, cause: `${issue.cause}, so the part is left out` }))

// How many rules read each part or made property, by its key: directly, or through the defaults
// and formulas of what they read (`readsOf`). A rule left out for its shape (a class or decoration
// this release hasn't, or an earlier rule for the same elements) isn't counted: its settings aren't
// read, and nothing of it is written to lose.
function rulesReading(
	readsOf: ReadonlyMap<string, readonly string[]>,
	ruleReads: ReadonlyMap<RulePiece, ReadonlySet<string>>,
): Map<string, number> {
	const count = new Map<string, number>()
	for (const direct of ruleReads.values()) {
		const reached = new Set<string>()
		const reach = (key: string) => {
			if (reached.has(key)) return
			reached.add(key)
			for (const next of readsOf.get(key) ?? []) reach(next)
		}
		for (const key of direct) reach(key)
		for (const key of reached) count.set(key, (count.get(key) ?? 0) + 1)
	}
	return count
}

// What the stylesheet says about the themes kept: the light one is the main theme when the site chose
// none, or chose one left out.
function publishedThemesOf(themes: readonly KeptTheme[], modes: ModeThemes): PublishedThemes {
	const [main] = themes
	if (main === undefined) throw new Error('No theme is on')
	const classOf = (id: string | undefined) => themes.find((theme) => theme.id === id)?.class
	const dark = classOf(modes.dark)
	return {
		on: themes.map((theme) => theme.class),
		light: classOf(modes.light) ?? main.class,
		...(dark === undefined ? {} : { dark }),
	}
}

// ─── The themes' records ─────────────────────────────────────────────────
// A theme's record says where it applies (its class) and what it builds on (its parent). The main
// theme's can't be read: the build stops, as nothing could be written for the page. Another's: it's
// left out with its children, which can't work without it, in one warning. Its stated versions are
// read only for the advice after a rollback.

const CHILDREN_TOO = '. Its children are left out with it: '

function themesOn(
	pieces: readonly ThemePieces[],
	partsCss: ThemePartsCss,
	findings: Finding[],
): ThemeOn[] {
	const on: ThemeOn[] = []
	// The finding for a theme left out, by its id, which its children's names join.
	const leftOut = new Map<string, Finding>()
	for (const [at, themePieces] of pieces.entries()) {
		const { record } = themePieces
		const classOf =
			record.class !== null && CLASS_AND_PART_NAME.test(record.class)
				? record.class
				: undefined
		if (at === 0 && classOf === undefined)
			throw new BuildStop(
				'mainThemeDamaged',
				`The main theme, ${record.name}, has no class that can be read, so nothing can be written for the page`,
			)
		const parentOut = record.parent === null ? undefined : leftOut.get(record.parent)
		if (parentOut) {
			parentOut.cause += parentOut.cause.includes(CHILDREN_TOO)
				? `, ${record.name}`
				: `${CHILDREN_TOO}${record.name}`
			leftOut.set(record.id, parentOut)
			continue
		}
		const cause =
			classOf === undefined
				? "Its class can't be read"
				: at > 0
					  && record.parent !== null
					  && !on.some(({ theme }) => theme.id === record.parent)
					? "Its parent isn't on before it"
					: undefined
		if (classOf === undefined || cause !== undefined) {
			const finding: Finding = {
				themeId: record.id,
				theme: record.name,
				piece: 'the theme',
				outcome: 'leftOut',
				cause: cause ?? "Its class can't be read",
			}
			findings.push(finding)
			leftOut.set(record.id, finding)
			continue
		}
		const theme: PartsTheme = {
			id: record.id,
			name: record.name,
			class: classOf,
			parent: record.parent,
		}
		// Themes are two levels deep (T-185). One built on a child is written as any child is: its
		// own class to the main theme's, reading its parent's parts. So it's kept (T-206).
		const parentOn = on.find(({ theme: { id } }) => id === record.parent)
		partsCss.addTheme(theme)
		on.push({ pieces: themePieces, theme })
		if (parentOn && parentOn.theme.parent !== null)
			findings.push({
				themeId: record.id,
				theme: record.name,
				piece: 'the theme',
				outcome: 'kept',
				severity: 'error',
				cause: `It's built on ${parentOn.theme.name}, which is itself built on another theme: themes are two levels deep, a main theme and the themes built on it`,
			})
		const advice = rollbackAdvice(record.sitefreqRange)
		if (advice)
			findings.push({
				themeId: record.id,
				theme: record.name,
				piece: 'the theme',
				outcome: 'advice',
				severity: 'error',
				cause: advice,
			})
		for (const { piece, fault } of themePieces.unmade)
			findings.push({
				themeId: record.id,
				theme: record.name,
				piece,
				outcome: 'leftOut',
				cause: fault,
			})
	}
	return on
}

// What a theme's stated versions advise, if anything: one made on a newer platform than this, as
// after a rollback. Install refuses such a theme, so only a rollback brings one.
function rollbackAdvice(range: string): string | undefined {
	const madeOn = madeOnSitefreq(range)
	if (madeOn === undefined) return "Its stated Sitefreq versions can't be read"
	return semver.gt(madeOn, PLATFORM_VERSION)
		? `It was made on Sitefreq ${madeOn}, newer than this one (${PLATFORM_VERSION}): update Sitefreq again, or switch to an older release of the theme`
		: undefined
}

// ─── A rule ──────────────────────────────────────────────────────────────

interface RuleContext {
	partsCss: ThemePartsCss
	madeBy: ReadonlyMap<string, ReadonlyMap<string, WrittenValue>>
	on: readonly ThemeOn[]
	// The selectors this theme's rules before it kept.
	selectors: ReadonlySet<string>
	rewriteForComponentBlocks: (selector: string) => string | null
	clashes: MadeAndPlainClashes
	report: (theme: PartsTheme, piece: string, issues: readonly Issue[], kept: boolean) => void
	attempt: <T>(issues: Issue[], write: () => T) => T | undefined
	// Counts the rule as reading a part or joining a made property (partKey, madeKey).
	reads: (key: string) => void
	// A part of a theme that's on, as declared: the theme's own or its parent's.
	partOf: (theme: PartsTheme, whose: 'own' | 'parent', name: string) => PartPiece | undefined
	// Why a setting's value doesn't fit what it sets, if it doesn't.
	fitOf: (theme: PartsTheme, value: ThemeValue, target: SettingTarget) => string | undefined
}

// A made mask is a list of layers that each hide, as a scroll area's two fades are: the fixed CSS
// shows only what every layer shows.
const MASKS_INTERSECT: [string, string] = ['mask-composite', 'intersect']

// The rule as CSS, or undefined when it's left out. A rule naming a class or decoration this
// release hasn't goes whole, never the class alone, which would widen it.
function ruleShape(themeOn: ThemeOn, rule: RulePiece, context: RuleContext): ShapeCss | undefined {
	const { theme } = themeOn
	const { partsCss, report, attempt } = context
	const { shape } = rule
	const label = ruleLabel(shape)
	const issues: Issue[] = []
	if (shape.styled.length === 0) issues.push({ effect: 'leaveOut', cause: 'It names no class' })
	if ((shape.relation === null) !== (shape.related.length === 0))
		issues.push({ effect: 'leaveOut', cause: "Its other element's classes can't be read" })
	if (shape.decoration !== null && !THEME_NAME_SHAPES.decoration.test(shape.decoration))
		issues.push({ effect: 'leaveOut', cause: "Its decoration can't be read" })
	else if (shape.decoration !== null) issues.push(...nameIssues('decoration', [shape.decoration]))
	issues.push(...nameIssues('class', [...shape.styled, ...shape.related]))
	if (shape.element !== null) issues.push(...nameIssues('element', [shape.element]))
	const place = goes(issues) ? undefined : placeOfRule(shape, CLASS_FACTS)
	if (place && context.selectors.has(place.selector))
		issues.push({
			effect: 'leaveOut',
			cause: SAME_ELEMENTS,
		})
	if (place === undefined || goes(issues)) {
		report(theme, label, issues, false)
		return undefined
	}

	const declared = new Map<string, string>()
	const steps: string[] = []
	// Adds what a piece declares, unless it gives a name already declared another value.
	const declare = (pieceIssues: Issue[], entries: readonly [string, string][]) => {
		const clash = entries.some(([name, css]) => {
			const already = declared.get(name)
			return already !== undefined && already !== css
		})
		if (clash) {
			pieceIssues.push({
				effect: 'leaveOut',
				cause: 'Another setting of the rule already sets what it sets, to something else',
			})
			return false
		}
		for (const [name, css] of entries) declared.set(name, css)
		return true
	}

	// Its settings: properties, spec parts, its parts, its parent's parts, each by name.
	const order = { property: 0, specPart: 1, own: 2, parent: 3 }
	const rank = (target: SettingTarget) =>
		target.kind === 'part' ? order[target.whose] : order[target.kind]
	const settings = rule.settings.toSorted(
		(a, b) => rank(a.target) - rank(b.target) || byCodeUnit(a.target.name, b.target.name),
	)
	let positionedAbsolutely = false
	for (const { target, value } of settings) {
		const read = valueRead(value, (given) => (given === null ? [] : valueFindings(given)))
		const settingIssues = read.issues
		if (target.kind === 'property' || target.kind === 'specPart')
			settingIssues.unshift(...nameIssues(target.kind, [target.name]))
		if (target.kind === 'property')
			settingIssues.push(
				...brokenButKept([
					outOfPlace(shape, target.name),
					...context.clashes(rule, false, target.name),
				]),
			)
		// Sitefreq still writes it, on the rule's elements in place of the formula where the rule
		// wins, so it's kept (T-206).
		if (target.kind === 'part' && context.partOf(theme, target.whose, target.name)?.workedOut)
			settingIssues.push({
				effect: 'keep',
				severity: 'warning',
				cause: "It's a formula part, which no rule sets: it's worked out from its formula on each element that reads it",
			})
		for (const key of readKeys(theme, read.found)) context.reads(key)
		const given = read.value
		const written = attempt(settingIssues, () => {
			if (given === undefined) return undefined
			const cssName = target.kind === 'part' ? partsCss.partName(theme, target) : target.name
			return { cssName, value: partsCss.writeValue(theme, target, given) }
		})
		if (written !== undefined && given !== undefined && given !== null)
			settingIssues.push(...brokenButKept([context.fitOf(theme, given, target)]))
		const kept =
			written !== undefined
			&& declare(settingIssues, [
				[written.cssName, written.value.css],
				...written.value.declarations,
			])
		if (kept && written) {
			steps.push(...written.value.steps)
			if (target.kind === 'property' && target.name === 'position' && given === 'absolute')
				positionedAbsolutely = true
		}
		report(theme, ruleSettingWords(label, target), settingIssues, kept)
	}

	// The made properties it joins: each its own theme's formula, else its nearest parent's.
	for (const property of rule.makes) {
		const makeIssues = [
			...nameIssues('property', [property]),
			...brokenButKept([
				outOfPlace(shape, property),
				...context.clashes(rule, true, property),
			]),
		]
		const maker = makerOf(themeOn, property, context.on)
		if (maker) context.reads(madeKey(maker.id, property))
		const formula = maker && context.madeBy.get(maker.id)?.get(property)
		if (!formula)
			makeIssues.push({
				effect: 'leaveOut',
				cause: `Neither it nor a parent that's on makes ${property}, or its formula is left out`,
			})
		const entries: [string, string][] = formula
			? [
					[property, formula.css],
					...formula.declarations,
					...(property === 'mask-image' ? [MASKS_INTERSECT] : []),
				]
			: []
		const kept = formula !== undefined && !goes(makeIssues) && declare(makeIssues, entries)
		if (kept) steps.push(...formula.steps)
		report(theme, ruleMakesWords(label, property), makeIssues, kept)
	}

	if (declared.size === 0)
		issues.push({ effect: 'leaveOut', cause: 'Nothing of it is left to write' })
	const rewritten = goes(issues) ? null : context.rewriteForComponentBlocks(place.selector)
	if (!goes(issues) && rewritten === null)
		issues.push({
			effect: 'keep',
			severity: 'warning',
			cause: "Sitefreq can't fit its selector to the blocks components draw, so it styles only plain blocks",
		})
	const kept = !goes(issues)
	report(theme, label, issues, kept)
	if (!kept) return undefined
	partsCss.keep(steps)
	return {
		selector: place.selector,
		forComponentBlocks: rewritten,
		layer: place.layer,
		order: place.order,
		declarations: [...declared],
		...(positionedAbsolutely && shape.decoration !== null
			? { placesDecorationIn: place.box }
			: {}),
	}
}

// The nearest theme from this one up that makes a property meeting this one (the same, or one
// setting a longhand it sets: madeOrPlain.ts), and that property.
function makerMeeting(
	themeOn: ThemeOn,
	property: string,
	on: readonly ThemeOn[],
): { theme: PartsTheme; property: string; why: string } | undefined {
	for (const at of themesUp(themeOn, on))
		for (const made of at.pieces.madeProperties) {
			const met = propertiesMeet(property, made.property)
			if (met) return { theme: at.theme, property: made.property, why: met.why }
		}
	return undefined
}

// A theme that's on, then each theme it's built on that's on, nearest first.
function* themesUp(themeOn: ThemeOn, on: readonly ThemeOn[]): Generator<ThemeOn> {
	for (let at: ThemeOn | undefined = themeOn; at !== undefined;) {
		yield at
		const parent: string | null = at.theme.parent
		at = parent === null ? undefined : on.find(({ theme }) => theme.id === parent)
	}
}

// Names for a message that fits a warning's length: the first three, and how many more.
function namedAndCounted(names: readonly string[]): string {
	const shown = names.slice(0, 3).join(', ')
	const more = names.length - 3
	return more <= 0 ? shown : `${shown} and ${more} more ${more === 1 ? 'token' : 'tokens'}`
}

// The theme whose formula a rule joins for a made property: its own theme, else its nearest parent
// that has one, whether or not the formula could be written.
function makerOf(
	themeOn: ThemeOn,
	property: string,
	on: readonly ThemeOn[],
): PartsTheme | undefined {
	for (const at of themesUp(themeOn, on))
		if (at.pieces.madeProperties.some((made) => made.property === property)) return at.theme
	return undefined
}
