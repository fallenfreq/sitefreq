// The one way the stylesheet is built: every caller (an admin's browser after an update, the seed
// command, the tests' setup, the preview) builds through buildStylesheet, from the design's rows.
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
import { TOKEN_DEFAULTS } from '@sitefreq/design-system/tokens'
import semver from 'semver'
import type { CollapseThreshold } from '../schemas/layout.js'
import { PLATFORM_VERSION } from '../version.js'
import { BuildRefusal, BuildStop } from './buildErrors.js'
import { type Finding, type Outcome, type StoredWarnings, warningsOf } from './buildWarnings.js'
import { byCodeUnit } from './codeUnits.js'
import { type PartsTheme, ThemePartsCss, type WrittenValue } from './css/themePartsCss.js'
import { type ShapeCss, placeOfRule } from './css/themeShapesCss.js'
import { byTokenName, tokenDeclarations } from './css/themeTokensCss.js'
import { CLASS_FACTS, componentBlocksSelector, emitStylesheet } from './generateCss.js'
import { type NameKind, OUTCOME_OF_A_NAME_THE_RELEASE_HASNT, nameIssue } from './releaseNames.js'
import type { Shape } from './shapeKey.js'
import type { StoredValueRead } from './storedValue.js'
import { tooLargeToStore } from './stylesheetLimit.js'
import {
	CLASS_AND_PART_NAME,
	type ReleaseIssue,
	THEME_NAME_SHAPES,
	type ValueFinding,
	findingIssue,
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
import type { ThemeRows } from './themeRead.js'
import { type EnabledToken, enabledTokensOf } from './themeTokens.js'

// What a caller catches: the build's stops.
export { BuildStop } from './buildErrors.js'

/** What the stylesheet is built from: the enabled themes in order, their rows, the widths. */
export interface StylesheetBuildInput {
	themeIds: string[]
	themeRows: ThemeRows
	collapseThresholds: CollapseThreshold[]
}

/** The stylesheet, and the token list and warnings stored with it. */
export interface BuiltStylesheet {
	css: string
	enabledTokens: EnabledToken[]
	warnings: StoredWarnings
}

// ─── A piece's issues ────────────────────────────────────────────────────

// What one thing about a piece does to it: kept as stored with a warning, kept with a deprecated
// name, the piece left out, or never written.
type Effect = 'keep' | 'deprecated' | 'leaveOut' | 'neverWrite'
interface Issue {
	effect: Effect
	cause: string
}

const goes = (issues: readonly Issue[]) =>
	issues.some(({ effect }) => effect === 'leaveOut' || effect === 'neverWrite')

// What this release's issue does to the piece holding it.
function issueOf(found: ReleaseIssue): Issue {
	const effect: Effect =
		found.is === 'loadsFromElsewhere'
			? 'neverWrite'
			: found.is === 'deprecated'
				? 'deprecated'
				: found.is === 'hasNot'
					  && OUTCOME_OF_A_NAME_THE_RELEASE_HASNT[found.kind] === 'leftOut'
					? 'leaveOut'
					: 'keep'
	return { effect, cause: found.message }
}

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
}

// The defaults a build fills the main theme's tokens from: the spec's, unless a test gives its own.
interface BuildOptions {
	tokenDefaults?: Readonly<Partial<Record<string, unknown>>>
}

export function buildStylesheet(
	input: StylesheetBuildInput,
	{ tokenDefaults = TOKEN_DEFAULTS }: BuildOptions = {},
): BuiltStylesheet {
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
		for (const { effect, cause } of issues) {
			const outcome: Outcome | undefined = kept
				? effect === 'deprecated'
					? 'deprecated'
					: effect === 'keep'
						? 'kept'
						: undefined
				: effect === 'neverWrite'
					? 'neverWritten'
					: effect === 'leaveOut'
						? 'leftOut'
						: undefined
			if (outcome === undefined) continue
			const finding: Finding = { themeId: theme.id, theme: theme.name, piece, outcome, cause }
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
	const on = themesOn(themePieces(input.themeRows, input.themeIds), partsCss, findings)

	// Tokens.
	const tokens = on.map(({ pieces, theme }) => {
		const declared: [string, string][] = []
		for (const token of pieces.tokens) {
			const { issues, value } = valueRead(token.value, tokenValueFindings)
			issues.unshift(...nameIssues('token', [token.name]))
			const written = attempt(issues, () =>
				value === undefined ? undefined : tokenDeclarations(token.name, value),
			)
			if (written) declared.push(...written)
			report(theme, `the token ${token.name}`, issues, written !== undefined)
		}
		return declared.toSorted(byTokenName)
	})
	// Defaults fill the main theme's tokens it doesn't set or whose value is left out, so each
	// token's classes exist and the editor offers them. Never into the theme itself.
	const [mainTokens] = tokens
	if (mainTokens) {
		const set = new Set(mainTokens.map(([name]) => name))
		for (const [name, given] of Object.entries(tokenDefaults)) {
			if (set.has(name) || given === undefined) continue
			// The spec's own defaults: one that can't be written is a bug, as its tests show.
			mainTokens.push(...tokenDeclarations(name, themeTokenValue.parse(given)))
		}
		mainTokens.sort(byTokenName)
	}
	const enabledTokens = enabledTokensOf(tokens)

	// Parts, each with its default or formula if that can be written. A part's fate is known here,
	// unless it's a formula part whose formula is still to be written; a default's, once written.
	const waiting: WaitingPart[] = []
	for (const themeOn of on)
		for (const part of themeOn.pieces.parts) {
			const { theme } = themeOn
			const piece = `the part ${part.name}`
			const setPiece = `${piece}'s ${part.workedOut ? 'formula' : 'default'}`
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
				})
		}

	// Children's values for their parents' parts, for the whole theme.
	const themeWide = on.map(({ pieces, theme }) => {
		const declared: [string, string][] = []
		for (const given of pieces.themeWide) {
			const { issues, value } = valueRead(given.value, valueFindings)
			const written = attempt(issues, () =>
				value === undefined ? undefined : partsCss.addThemeWide(theme, given.part, value),
			)
			if (written) declared.push(written)
			report(
				theme,
				`its value for its parent's part ${given.part}`,
				issues,
				written !== undefined,
			)
		}
		return declared
	})

	// Part defaults and formulas, each written once, what it reads first, whichever piece reads it
	// first; then each is reported, with a formula part's own issues.
	for (const { themeOn, part, piece, setPiece, partIssues, setIssues, key } of waiting) {
		const { theme } = themeOn
		const why = partsCss.writeDefaultOrFormula(theme, part.name)
		if (why) {
			const refused: Issue[] = [{ effect: 'leaveOut', cause: why.message }]
			report(theme, setPiece, part.workedOut ? takesThePart(refused) : refused, false, key)
			continue
		}
		if (part.workedOut) report(theme, piece, partIssues, true, key)
		report(theme, setPiece, setIssues, true, key)
	}

	// Made properties' formulas, each written once.
	const madeBy = new Map<string, Map<string, WrittenValue>>()
	for (const { pieces, theme } of on) {
		const made = new Map<string, WrittenValue>()
		madeBy.set(theme.id, made)
		for (const given of pieces.madeProperties) {
			const key = madeKey(theme.id, given.property)
			const { issues, value, found } = valueRead(given.value, valueFindings)
			readsOf.set(key, readKeys(theme, found))
			issues.unshift(...nameIssues('property', [given.property]))
			const written = attempt(issues, () =>
				value === undefined
					? undefined
					: partsCss.writeValue(theme, { kind: 'property', name: given.property }, value),
			)
			if (written) made.set(given.property, written)
			report(theme, `its formula for ${given.property}`, issues, written !== undefined, key)
		}
	}

	// Rules.
	const rewriteForComponentBlocks = componentBlocksSelector(input.collapseThresholds)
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
				report,
				attempt,
				reads: (key) => reads.add(key),
			})
			if (shape) {
				kept.push(shape)
				selectors.add(shape.selector)
			}
		}
		return kept
	})

	const css = emitStylesheet({
		themes: on.map(({ theme }) => ({ id: theme.id, class: theme.class })),
		tokens,
		themeWide,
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
	return { css, enabledTokens, warnings: warningsOf(findings) }
}

// A formula part's formula left out: the part goes with it.
const takesThePart = (issues: readonly Issue[]): Issue[] =>
	issues.map(({ effect, cause }) => ({ effect, cause: `${cause}, so the part is left out` }))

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
		partsCss.addTheme(theme)
		on.push({ pieces: themePieces, theme })
		const advice = rollbackAdvice(record.sitefreqRange)
		if (advice)
			findings.push({
				themeId: record.id,
				theme: record.name,
				piece: 'the theme',
				outcome: 'advice',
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
	const madeOn = semver.validRange(range) === null ? null : semver.minVersion(range)
	if (madeOn === null) return "Its stated Sitefreq versions can't be read"
	return semver.gt(madeOn, PLATFORM_VERSION)
		? `It was made on Sitefreq ${madeOn.version}, newer than this one (${PLATFORM_VERSION}): update Sitefreq again, or switch to an older release of the theme`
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
	report: (theme: PartsTheme, piece: string, issues: readonly Issue[], kept: boolean) => void
	attempt: <T>(issues: Issue[], write: () => T) => T | undefined
	// Counts the rule as reading a part or joining a made property (partKey, madeKey).
	reads: (key: string) => void
}

// A rule as the author would know it: its classes, element, decoration and relation.
function ruleLabel({ element, styled, decoration, keyboardFocus, relation, related }: Shape) {
	const classes = (names: readonly string[]) => names.map((name) => `.${name}`).join('')
	const own = `${element ?? ''}${classes(styled)}${keyboardFocus ? ':focus-visible' : ''}${decoration === null ? '' : `::${decoration}`}`
	const words = { inside: 'inside', hasChild: 'with a child', has: 'with' } as const
	return `the rule for ${own}${relation === null ? '' : ` ${words[relation]} ${classes(related)}`}`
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
			cause: 'An earlier rule of the theme styles the same elements',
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
		const words =
			target.kind === 'property'
				? target.name
				: target.kind === 'specPart'
					? `spec part ${target.name}`
					: `${target.whose === 'own' ? '' : "parent's "}part ${target.name}`
		const read = valueRead(value, (given) => (given === null ? [] : valueFindings(given)))
		const settingIssues = read.issues
		if (target.kind === 'property' || target.kind === 'specPart')
			settingIssues.unshift(...nameIssues(target.kind, [target.name]))
		for (const key of readKeys(theme, read.found)) context.reads(key)
		const given = read.value
		const written = attempt(settingIssues, () => {
			if (given === undefined) return undefined
			const cssName = target.kind === 'part' ? partsCss.partName(theme, target) : target.name
			return { cssName, value: partsCss.writeValue(theme, target, given) }
		})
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
		report(theme, `${label}: its ${words}`, settingIssues, kept)
	}

	// The made properties it joins: each its own theme's formula, else its nearest parent's.
	for (const property of rule.makes) {
		const makeIssues = nameIssues('property', [property])
		const maker = makerOf(themeOn, property, context)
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
		report(theme, `${label}: making ${property}`, makeIssues, kept)
	}

	if (declared.size === 0)
		issues.push({ effect: 'leaveOut', cause: 'Nothing of it is left to write' })
	const rewritten = goes(issues) ? null : context.rewriteForComponentBlocks(place.selector)
	if (!goes(issues) && rewritten === null)
		issues.push({
			effect: 'keep',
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

// The theme whose formula a rule joins for a made property: its own theme, else its nearest parent
// that has one, whether or not the formula could be written.
function makerOf(themeOn: ThemeOn, property: string, { on }: RuleContext): PartsTheme | undefined {
	for (let at: ThemeOn | undefined = themeOn; at !== undefined;) {
		if (at.pieces.madeProperties.some((made) => made.property === property)) return at.theme
		const parent: string | null = at.theme.parent
		at = parent === null ? undefined : on.find(({ theme }) => theme.id === parent)
	}
	return undefined
}
