import { COLLAPSING_LAYOUTS, COLUMN_LAYOUTS } from '@sitefreq/design-system/layouts'
import {
	CLASS_FAMILIES,
	COLOUR_KINDS,
	type ColourKind,
	type ColourProperty,
	type TokenProperty,
	findToken,
} from '@sitefreq/design-system/tokens'
import { CLASS_KINDS, type ClassKind } from '@sitefreq/design-system/vocabulary'
import { count, max } from 'drizzle-orm'
import type { Db } from '../db.js'
import { collapseThresholds } from '../schemas/layout.js'
import {
	type Theme,
	classPseudoClasses,
	classVocabulary,
	enabledThemes,
	madePropertyShapes,
	parts,
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeRuleClasses,
	themeRules,
	themeSettings,
	themes,
} from '../schemas/theme.js'
import { type CollapseThreshold, listCollapseThresholds } from './collapseThresholds.js'
import { blockSpacing } from './css/blockSpacing.js'
import { elementDefaults } from './css/elementDefaults.js'
import { EMBEDS } from './css/embeds.js'
import { HIGH_CONTRAST } from './css/highContrast.js'
import { NODE_VIEWS } from './css/nodeViews.js'
import { RESET, SPEC_PARTS_KEPT_BY_THEIR_BOX } from './css/reset.js'
import { BETWEEN_CHILDREN, SF_FIXED } from './css/sfFixed.js'
import { BLEEDS_FROM_DOCUMENT, SL_COMBINED } from './css/slCombined.js'
import {
	COLLAPSE_CLASS_SELECTOR,
	COLLAPSE_HOST_SELECTOR,
	DOCUMENT_CONTAINER,
	SIZED_BY_CONTENT_SELECTOR,
	SL_LAYOUT,
	SWAP_CLASS_SELECTOR,
	type WidthBand,
	forBlocks,
	shownAlways,
	shownIn,
	widthBands,
} from './css/slLayout.js'
import { SL_OBJECT } from './css/slObject.js'
import { ThemePartsCss } from './css/themePartsCss.js'
import { type ClassFacts, type ShapeCss, themeShapes } from './css/themeShapesCss.js'
import { tokenDeclarations, tokenRoleName } from './css/themeTokensCss.js'
import { ValidationError } from './errors.js'
import type { ThemeFile } from './themeFile.js'
import { readThemeFiles } from './themeRead.js'
import { listEnabledThemes } from './themes.js'
import { enabledTokensOf } from './themeTokens.js'
import { KIND_TO_LAYER, type Layer } from './types.js'

// ─── Public API ──────────────────────────────────────────────────────────
// `emitStylesheet` is the pure builder. `getStylesheet` wraps it with an
// in-isolate memo keyed by `themeSignature` — cheap aggregate query that
// changes whenever themes/tokens/rules/vocabulary do.

// Only enabled themes are written, in the list's order, each inside its class; the first, the
// main theme, also for the whole page.
export async function emitStylesheet(db: Db): Promise<string> {
	const [themesList, classes, collapseThresholds] = await Promise.all([
		listEnabledThemes(db),
		readClassFacts(db),
		listCollapseThresholds(db),
	])
	const starts = whereThemesStart(themesList)
	const themeFiles = await readThemeFiles(
		db,
		themesList.map(({ id }) => id),
	)
	const enabledTokens = enabledTokensOf(themeFiles)
	if (enabledTokens.length === 0) throw new ValidationError('No enabled theme has tokens')

	const buckets = classifyTokens(enabledTokens)
	const partsCss = new ThemePartsCss(themeFiles)
	const filesById = new Map(themeFiles.map((file) => [file.id, file]))
	const shapes = themeFiles.map((file) => themeShapes(file, filesById, partsCss, classes))
	// The lines between children go with the main theme's rules, whose scope is the whole page.
	const betweenChildren = BETWEEN_CHILDREN.map(
		({ className, selector, declarations }): ShapeCss => {
			const facts = classes.get(className)
			if (!facts) throw new Error(`The class ${className} isn't in the list`)
			return { selector, layer: KIND_TO_LAYER[facts.kind], order: facts.order, declarations }
		},
	)
	const rulesByLayer = groupShapesByLayer(
		themesList,
		shapes.map((own, i) => (i === 0 ? [...own, ...betweenChildren] : own)),
	)
	const bands = widthBands(collapseThresholds)
	const rich = (layer: Layer) => emitRichLayer(layer, starts.scoped, rulesByLayer, bands)

	const sections = [
		HEADER,
		RESET,
		// After every value is written, as writing names the steps it registers.
		partsCss.registrations(),
		emitThemeReset(starts, partsCss, shapes, bands),
		elementDefaults(starts.baseLookOn),
		emitTokenBlocks(starts, themeFiles, partsCss),
		rich('sf-element'),
		SF_FIXED,
		rich('sf-bundle'),
		rich('sf-variant'),
		rich('sf-context'),
		emitSemanticLayer(buckets.semantic),
		emitUtilityLayer(buckets),
		rich('sf-state'),
		rich('sl-layout'),
		// Fixed CSS comes after the DB rules of its layer, but themes' rules are scoped, so they
		// still win ties with it (emitRichLayer).
		SL_LAYOUT,
		SL_OBJECT,
		SL_COMBINED,
		emitCollapseLayer(collapseThresholds, bands),
		// How a TipTap document's blocks sit, in the editor and on published pages.
		NODE_VIEWS,
		blockSpacing(bands),
		EMBEDS,
		emitEditorLayer(buckets),
		HIGH_CONTRAST,
	]
	return sections.filter((s) => s.length > 0).join('\n')
}

export interface CachedCss {
	css: string
	etag: string
}

let cache: { signature: string; result: CachedCss } | null = null

export async function getStylesheet(db: Db): Promise<CachedCss> {
	const signature = await themeSignature(db)
	if (cache && cache.signature === signature) return cache.result
	const css = await emitStylesheet(db)
	// The ETag is a hash of the stylesheet itself, so any change gives a new one: DB data, or
	// the fixed CSS and the code that writes it. The signature only decides when to rebuild; new
	// code runs in a new isolate, so it never keeps a stale build.
	const result: CachedCss = { css, etag: `"${await contentHash(css)}"` }
	cache = { signature, result }
	return result
}

async function contentHash(text: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text))
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

// Tables whose rows the signature counts, as an add or remove there changes the CSS.
const COUNTED_TABLES = [
	classPseudoClasses,
	parts,
	themeRules,
	themeRuleClasses,
	themeSettings,
	madePropertyShapes,
	settingPartReads,
	settingTokenReads,
	settingSpecPartReads,
]

// Signature for the in-isolate cache: it changes whenever the generated CSS can. Each table
// gives its row count (an add or remove); themes, vocabulary and collapse thresholds also give
// their latest `updated_at` (an edit; a change to a theme's rows bumps its theme's through
// `touchTheme`). The enabled themes give their ids in order, as a reorder changes no count.
export async function themeSignature(db: Db): Promise<string> {
	const [enabled, themeAgg, vocabAgg, collapseThresholdAgg, counts] = await Promise.all([
		db
			.select({ themeId: enabledThemes.themeId })
			.from(enabledThemes)
			.orderBy(enabledThemes.position),
		db
			.select({ max: max(themes.updatedAt), count: count() })
			.from(themes)
			.get(),
		db
			.select({ max: max(classVocabulary.updatedAt), count: count() })
			.from(classVocabulary)
			.get(),
		db
			.select({ max: max(collapseThresholds.updatedAt), count: count() })
			.from(collapseThresholds)
			.get(),
		Promise.all(COUNTED_TABLES.map((table) => db.select({ count: count() }).from(table).get())),
	])
	// Drizzle types `.get()` as `T | undefined`, but aggregate queries
	// always return exactly one row. Narrow with a throw.
	if (!themeAgg || !vocabAgg || !collapseThresholdAgg)
		throw new Error('themeSignature: aggregate query returned no row')
	const rowCounts = counts.map((row) => {
		if (!row) throw new Error('themeSignature: aggregate query returned no row')
		return row.count
	})

	const maxMs = themeAgg.max === null ? 0 : themeAgg.max.getTime()
	const vocabMs = vocabAgg.max === null ? 0 : vocabAgg.max.getTime()
	const collapseMs = collapseThresholdAgg.max === null ? 0 : collapseThresholdAgg.max.getTime()
	const order = enabled.map((row) => row.themeId).join(',')
	return `${order}.${maxMs}.${themeAgg.count}.${vocabMs}.${vocabAgg.count}.${collapseMs}.${collapseThresholdAgg.count}.${rowCounts.join('.')}`
}

// ─── Header ─────────────────────────────────────────────────────────────

const HEADER = `/* Generated from D1 — written at runtime, do not cache stale. */
@layer reset, ui, sf-element, sf-bundle, sf-variant, sf-context, sf-semantic, sf-utility, sf-state, sl-layout, high-contrast;`

// ─── Where each theme applies ───────────────────────────────────────────
// The one place that says where themes start: the page and every element wearing an enabled
// theme's class (a theme root). At each theme root the theme stack is worked out again, so
// what is worked out from tokens follows the themes there, not the page around it
// (docs/design-system/themes/README.md, "Turning a theme on"). Within a scope the nearest theme
// wins, and from the same element the later in the list.

interface ScopedTheme {
	theme: Theme
	/** The `@scope` prelude: where this theme applies. */
	scope: string
}

interface ThemeStarts {
	scoped: ScopedTheme[]
	/** In a theme's scope: its own root and every theme root inside it, for its tokens. */
	tokensOn: string
	/** The page and every themed element but `<html>`, for the page's base look. */
	baseLookOn: string
}

function whereThemesStart(themesList: readonly Theme[]): ThemeStarts {
	const classes = themesList.map((theme) => {
		// setEnabledThemes refuses a theme with no class; the column allows one.
		if (theme.activationClass === null)
			throw new ValidationError(`Theme ${theme.id} has no class`)
		return `.${theme.activationClass}`
	})
	const [mainClass] = classes
	if (mainClass === undefined)
		throw new ValidationError('No theme is enabled — seed has not been applied')
	const all = classes.join(', ')
	return {
		// The main theme applies to the page too, so the page needs no class of its own; its
		// class starts the stack afresh, so the others stop there.
		scoped: themesList.map((theme, i) => ({
			theme,
			scope: i === 0 ? `(:root, ${mainClass})` : `(${classes[i]}) to (${mainClass})`,
		})),
		tokensOn: `:where(:scope, ${all})`,
		// Not <html>: there the base text size would change what rem is, and its background would
		// cover a theme's own body background below a short page.
		baseLookOn: `:where(body, :not(:root):is(${all}))`,
	}
}

// Added to the element a theme rule styles. In `@scope` a rule otherwise styles only what is
// inside the element wearing the theme's class; naming `:scope` lets it style that element too
// (`*` keeps the match as it was). The styled element must still be the theme's; the boxes a rule
// names around it (`.sf-divide-y > * + *`) may be outside.
const THEMED_ELEMENT_TOO = ':where(:scope, *)'

// ─── Tokens ─────────────────────────────────────────────────────────────

// Each theme's tokens go on its own root and every theme root inside its scope, so a token set
// from another (`--sf-primary: var(--sf-primary-4)`) is worked out again wherever a theme
// changes what it reads. Its theme-wide values for its parent's parts go with them, as they read
// only tokens. The main theme unsets those only other themes set, so its class starts afresh.
// Nothing unlayered sets a theme token, so `:where` costs nothing.
function emitTokenBlocks(
	{ scoped, tokensOn }: ThemeStarts,
	themeFiles: readonly ThemeFile[],
	partsCss: ThemePartsCss,
): string {
	const declarations = themeFiles.map((file) => [
		...tokenDeclarations(file),
		...partsCss.themeWideDeclarations(file),
	])
	const blocks: string[] = []
	for (const [i, { scope }] of scoped.entries()) {
		const own = declarations[i] ?? []
		const setHere = new Set(own.map(([name]) => name))
		const setElsewhere = new Set(
			declarations
				.slice(1)
				.flat()
				.map(([name]) => name),
		)
		const unset =
			i === 0
				? [...setElsewhere]
						.filter((name) => !setHere.has(name))
						.map((name): [string, string] => [name, 'initial'])
				: []
		const lines = [...own, ...unset]
		if (lines.length === 0) continue
		let block = `@scope ${scope} {\n\t${tokensOn} {\n`
		for (const [name, value] of lines) block += `\t\t${name}: ${value};\n`
		block += '\t}\n}'
		blocks.push(block)
	}
	return blocks.join('\n\n')
}

// ─── Token classification (drives the classes made from tokens) ─────────
// Which classes a setting makes is the spec's (design-system/tokens.ts): each setting's class families,
// the property each sets and its colour's alpha. How each family's CSS is written, and the
// stylesheet's sections and their order, are the generator's.

interface BucketEntry {
	suffix: string
	name: string
	/** The colour's alpha: its own where it has one (`--sf-border_alpha`), else solid. */
	alpha: string
}
interface Step {
	name: string
	step: string
}
interface Buckets {
	palette: BucketEntry[]
	semantic: (BucketEntry & { property: ColourProperty })[]
	/** By the property its class sets. */
	byProperty: Partial<Record<string, BucketEntry[]>>
	room: Step[]
	shadow: BucketEntry[]
	seeThrough: Step[]
}

function suffixOf(name: string): string {
	return name.replace(/^--sf-/, '')
}

// The colour classes' sections, by the start of the colour's name: `primary-5` and `primary`
// together, each `fg_on_` colour together.
function familyOf(suffix: string): string {
	const m = suffix.match(/^([a-z]+(?:_[a-z]+)?)(?:[-_].*)?$/)
	return m?.[1] ?? suffix
}

function classifyTokens(tokens: readonly { name: string }[]): Buckets {
	const b: Buckets = {
		palette: [],
		semantic: [],
		byProperty: {},
		room: [],
		shadow: [],
		seeThrough: [],
	}
	for (const tk of tokens) {
		// A token the spec hasn't makes no classes; setToken refuses one.
		const token = findToken(tk.name)
		if (!token) continue
		const entry: BucketEntry = {
			suffix: suffixOf(tk.name),
			name: tk.name,
			alpha: token.strength ? `var(${token.strength})` : '1',
		}
		for (const made of token.makes) {
			if (made.family === 'property') (b.byProperty[made.property] ??= []).push(entry)
			else if (made.family === 'themeColour')
				b.semantic.push({ ...entry, property: made.property })
			else if (made.family === 'colour') b.palette.push(entry)
			else if (made.family === 'shadow') b.shadow.push(entry)
			else if (token.step !== undefined)
				b[made.family].push({ name: tk.name, step: token.step })
		}
	}
	return b
}

// ─── Theme rules, grouped for the layers ────────────────────────────────

interface SelectorBlock {
	// Sorts the block within its layer.
	order: number
	declarations: [string, string][]
}
type LayerRules = Map<string, Map<string, SelectorBlock>>
// themeId → selector → block

// Each class a rule may name, with its kind, order number and pseudo-classes: the list the rules'
// classes point at.
async function readClassFacts(db: Db): Promise<Map<string, ClassFacts>> {
	const [classes, pseudoClasses] = await db.batch([
		db
			.select({
				name: classVocabulary.name,
				kind: classVocabulary.kind,
				order: classVocabulary.cascadeOrder,
			})
			.from(classVocabulary),
		db.select().from(classPseudoClasses),
	])
	const pseudoOf = Map.groupBy(pseudoClasses, ({ className }) => className)
	return new Map(
		classes.map(({ name, kind, order }) => {
			if (!isClassKind(kind))
				throw new Error(`The class ${name} has a kind the list doesn't know: ${kind}`)
			const pseudo = (pseudoOf.get(name) ?? []).map((row) => row.pseudo)
			return [name, { kind, order, pseudoClasses: pseudo }]
		}),
	)
}

const isClassKind = (kind: string): kind is ClassKind => CLASS_KINDS.some((known) => known === kind)

function groupShapesByLayer(
	themesList: readonly Theme[],
	shapes: readonly (readonly ShapeCss[])[],
): Map<Layer, LayerRules> {
	const out = new Map<Layer, LayerRules>()
	for (const [i, theme] of themesList.entries())
		for (const { selector, layer, order, declarations } of shapes[i] ?? []) {
			let layerMap = out.get(layer)
			if (!layerMap) {
				layerMap = new Map()
				out.set(layer, layerMap)
			}
			let themeMap = layerMap.get(theme.id)
			if (!themeMap) {
				themeMap = new Map()
				layerMap.set(theme.id, themeMap)
			}
			// A theme holds each shape once (its shape key), so one selector is one rule.
			if (themeMap.has(selector))
				throw new ValidationError(`${theme.name} has two rules for ${selector}`)
			themeMap.set(selector, { order, declarations })
		}
	return out
}

// ─── Where theme rules start from ───────────────────────────────────────
// In `reset`, so any rule sets them over it. Passed-down parts start afresh where each theme
// starts, so a card's surface doesn't pass into a theme inside it. A decoration takes its box's
// parts that don't pass down, the spec's included. A box a decoration is placed against is
// `position: relative`: in its theme's scope, so only where that theme applies, and under any
// other positioning (a pinned element's `sticky`, a component's own).
function emitThemeReset(
	{ scoped }: ThemeStarts,
	partsCss: ThemePartsCss,
	shapes: readonly (readonly ShapeCss[])[],
	bands: readonly WidthBand[],
): string {
	const declare = (names: readonly string[], value: string) =>
		names.map((name) => `\t\t${name}: ${value};\n`).join('')
	let body = ''
	const passedDown = partsCss.passedDown()
	if (passedDown.length > 0) {
		const themeClasses = scoped.flatMap(({ theme }) =>
			theme.activationClass === null ? [] : [`.${theme.activationClass}`],
		)
		body += `\t${themeClasses.join(', ')} {\n${declare(passedDown, 'initial')}\t}\n`
	}
	const keptByTheirBox = [...partsCss.keptByTheirBox(), ...SPEC_PARTS_KEPT_BY_THEIR_BOX]
	body += `\t::before, ::after, ::placeholder {\n${declare(keptByTheirBox, 'inherit')}\t}\n`
	for (const [i, { scope }] of scoped.entries()) {
		const boxes = new Set(
			(shapes[i] ?? []).flatMap(({ placesDecorationIn: box }) =>
				box === undefined ? [] : [forNodeViews(box, shownAlways(bands)) ?? box],
			),
		)
		if (boxes.size > 0)
			body += `\t@scope ${scope} {\n\t\t${[...boxes].join(',\n\t\t')} {\n\t\t\tposition: relative;\n\t\t}\n\t}\n`
	}
	return `@layer reset {\n${body}}\n`
}

// ─── Rich-class emission ─────────────────────────────────────────────────

function emitRichLayer(
	layer: Layer,
	scoped: readonly ScopedTheme[],
	rulesByLayer: Map<Layer, LayerRules>,
	bands: readonly WidthBand[],
): string {
	const layerMap = rulesByLayer.get(layer)
	if (!layerMap || layerMap.size === 0) return ''

	// Theme rules are scoped rather than prefixed: @scope adds no specificity, so a theme
	// restyles a class without outranking the main theme's compound selectors. The nearest theme
	// wins when themes nest; where two apply from the same element (the page, with the dark
	// switch on), the later in the list wins, as its rules are written after. The element
	// wearing the theme's class is themed too (THEMED_ELEMENT_TOO).
	//   A scoped rule beats an unscoped one of equal specificity whatever their order, so a
	// theme's rule here beats the fixed CSS of its layer written after it (SL_LAYOUT); themes set
	// looks there, not layout (layout.md, "Theme contract").
	let body = ''
	for (const { theme, scope } of scoped) {
		const themeRules = layerMap.get(theme.id)
		if (!themeRules) continue
		body += `\t@scope ${scope} {\n${emitThemeBlocks(themeRules, '\t\t', bands)}\t}\n`
	}

	if (body.length === 0) return ''
	return `@layer ${layer} {\n${body}}\n`
}

// Within a layer, equal-specificity ties go to the later rule: sort by cascade_order,
// then alphabetically so unordered classes keep a stable, deterministic output.
function emitThemeBlocks(
	rules: Map<string, SelectorBlock>,
	indent: string,
	bands: readonly WidthBand[],
): string {
	let out = ''
	const sorted = [...rules.entries()].sort(
		([a, ba], [b, bb]) => ba.order - bb.order || a.localeCompare(b),
	)
	for (const [sel, { declarations }] of sorted) {
		const rule = (selector: string, at: string) =>
			`${at}${selector} {\n${declarations.map(([name, value]) => `${at}\t${name}: ${value};\n`).join('')}${at}}\n`
		const written = forNodeViews(sel, shownAlways(bands))
		out += rule(written ?? sel, indent)
		// A rule that picks a block "after another" is written again for each band between two
		// breakpoints, after a block shown there: in a document by the document's width, elsewhere
		// by the nearest container's, as hiding is. Elsewhere, two cases query differently from
		// hiding.
		//   A hide/show block with no container around it never hides, yet the rule skips the block
		// after it: the band copies need a container to apply, and the rule for blocks shown at
		// every width leaves hide/show blocks out.
		//   A rule drawn with ::before or ::after on a block that is itself a container
		// queries that block, not the box around it.
		//   "Elsewhere" is tested on the block styled, not the block before: a test on the block
		// before fails for every block in a document, and the browser then tries each block before
		// it in turn, so typing in the code view, with its thousands of highlighted pieces, lags.
		if (written === null || written === forBlocks(sel, '', THEMED_ELEMENT_TOO)) continue
		for (const band of bands) {
			const inDocuments = forBlocks(sel, shownIn(band), THEMED_ELEMENT_TOO)
			const elsewhere = forBlocks(sel, shownIn(band), OUTSIDE_DOCUMENTS + THEMED_ELEMENT_TOO)
			out += `${indent}@container ${DOCUMENT_CONTAINER} ${band.condition} {\n${rule(inDocuments, `${indent}\t`)}${indent}}\n`
			out += `${indent}@container ${band.condition} {\n${rule(elsewhere, `${indent}\t`)}${indent}}\n`
		}
	}
	return out
}

// A theme rule is written for the content tree; a block a component renders holds its child
// blocks in a content box (nodeViewSelectors.ts). Rewritten after sorting, so ties keep the
// order of the selector as written. A selector the helper can't rewrite is written as it is
// (which still works for plain blocks, but not on the element wearing the theme's class) and
// reported, rather than failing the whole stylesheet.
function forNodeViews(selector: string, shown: string): string | null {
	try {
		return forBlocks(selector, shown, THEMED_ELEMENT_TOO)
	} catch (error) {
		console.warn(`[sf-system] ${(error as Error).message}; emitted as written`)
		return null
	}
}

// ─── Layers made from tokens (semantic + utility + editor) ──────────────

function emitSemanticLayer(semantic: Buckets['semantic']): string {
	if (semantic.length === 0) return ''
	const sets = CLASS_FAMILIES.themeColour.classes.sets.prefix
	let out = '@layer sf-semantic {\n'
	for (const { suffix, name, alpha, property } of semantic)
		out += `\t.${sets}${suffix} { ${property}: rgb(var(${name}) / ${alpha}); }\n`
	return out + '}\n'
}

// The utility section each property's classes are written in, in the order they're written.
// Every property a setting can set has one, or its classes would go unwritten.
type PropertySection = 'Typography' | 'Radius' | 'Opacity'
const SECTION_OF: Record<TokenProperty, PropertySection> = {
	'font-family': 'Typography',
	'font-weight': 'Typography',
	'font-size': 'Typography',
	'line-height': 'Typography',
	'letter-spacing': 'Typography',
	'border-radius': 'Radius',
	opacity: 'Opacity',
}

function emitUtilityLayer(b: Buckets): string {
	const sections: string[] = []
	const sets = CLASS_FAMILIES.property.classes.sets.prefix
	const properties = (of: PropertySection, title: string = of) => {
		const list = Object.entries(SECTION_OF).flatMap(([property, itsSection]) =>
			itsSection === of ? [property] : [],
		)
		if (!list.some((property) => b.byProperty[property]?.length)) return
		let s = section(title)
		for (const property of list)
			for (const e of b.byProperty[property] ?? [])
				s += `\t.${sets}${e.suffix} { ${property}: var(${e.name}); }\n`
		sections.push(s)
	}

	properties('Typography')
	properties('Radius')

	if (b.room.length) {
		const gap = CLASS_FAMILIES.room.classes.gap.prefix
		const padding = CLASS_FAMILIES.room.classes.padding.prefix
		let s = section('Spacing — sets runtime --sf-gap / --sf-padding for layout primitives')
		for (const e of b.room) s += `\t.${gap}${e.step} { --sf-gap: var(${e.name}); }\n`
		for (const e of b.room) s += `\t.${padding}${e.step} { --sf-padding: var(${e.name}); }\n`
		sections.push(s)
	}

	if (b.shadow.length) {
		const shadow = CLASS_FAMILIES.shadow.classes.shadow.prefix
		const shadowColour = CLASS_FAMILIES.colour.classes.shadow.pairProperty
		let s = section(
			`Shadow — the token's shape, in ${shadowColour} where set, else the token's own colour`,
		)
		// Drawn from the token's roles, so the shadow colour class can recolour it. A token that is
		// a list of shadows has none, so its size class draws nothing.
		for (const e of b.shadow) {
			const role = (name: string) => `var(${tokenRoleName(e.name, name)})`
			s += `\t.${shadow}${e.suffix} { box-shadow: var(${tokenRoleName(e.name, 'inset')},) ${role('offsetX')} ${role('offsetY')} ${role('blur')} ${role('spread')} var(${shadowColour}, ${role('color')}); }\n`
		}
		sections.push(s)
	}

	properties('Opacity', 'Opacity — element-wide alpha; separate scale from channel-tint alphas')

	if (sections.length === 0) return ''
	return `@layer sf-utility {\n${sections.join('\n')}}\n`
}

const section = (title: string): string =>
	`\t/* ── ${title} ─────────────────────────────────────────── */\n`

// ─── Collapse layer ──────────────────────────────────────────────────────
// sl-collapse-* is vocabulary-only in the DB (var() is not valid in @container
// conditions). CSS is generated here from the collapse thresholds so the pixel widths
// can be embedded directly in @container conditions.
// Each collapsible layout primitive gets a compound selector per breakpoint.
//   Collapse queries the nearest container around a block (a box can't query itself): a
//     layout in COLLAPSE_HOSTS holding a collapsing element is one. So a block in one side of
//     a split queries the whole split; to stack by a side's width, make the side a layout (a
//     stack). A container takes no width from its content, so nothing sized by its content
//     becomes one (SIZED_BY_CONTENT_SELECTOR, and a menu that's a direct child of a popover's
//     scroll area or a placed box aligned sideways, hostsFor) — it would be 0 wide; what it
//     holds queries the next box out.
//   sl-hide-below-* / sl-show-below-* use the same widths to swap what shows: hidden at or
//     below the width, or shown only then (a menu button in place of inline links). They're
//     written per band between two breakpoints (slLayout.ts, widthBands), the bands block spacing
//     and the lines between a divide's children read too, so all three agree on what's shown. In a
//     document (the editor and published pages) they query the document: "hide below md" means the
//     page is at or below md, so a layout there doesn't become a container for them. On app screens
//     they query their container; with none around them they always show.
//   The document is always a container, named so the swap finds it past nearer ones;
//     a top-level block collapses against it.
//   A top-level block that bleeds out of a document in an inset is wider than the document,
//     so a layout there collapses by the box it bleeds into (sf-bleed-area, slCombined.ts)
//     instead. A block that bleeds is a container when it holds a collapsing element,
//     so what's inside queries it, not the narrower document; it's never sized by its content.

const COLLAPSE_GRID = COLUMN_LAYOUTS.map((name) => `.${name}`)
// The other layouts that collapse are rows that wrap (a cluster).
const columnLayouts = new Set<string>(COLUMN_LAYOUTS)
const COLLAPSE_FLEX = COLLAPSING_LAYOUTS.filter((name) => !columnLayouts.has(name)).map(
	(name) => `.${name}`,
)
const DOCUMENT = '.tiptap.ProseMirror'
const OUTSIDE_DOCUMENTS = `:where(:not(${DOCUMENT} *))`

// A collapsing layout at a breakpoint stacks: a grid goes to one column, a cluster to a
// column. `scope` narrows which ones, without adding specificity.
function stackRules(name: string, scope: string): string {
	const at = (layouts: string[]) =>
		layouts.map((s) => `\t\t${s}.sl-collapse-${name}${scope}`).join(',\n')
	return (
		`${at(COLLAPSE_GRID)} { grid-template-columns: 1fr; }\n`
		+ `${at(COLLAPSE_FLEX)} { flex-direction: column; align-items: stretch; }\n`
	)
}

function emitCollapseLayer(
	collapseThresholds: CollapseThreshold[],
	bands: readonly WidthBand[],
): string {
	if (collapseThresholds.length === 0) return ''

	const notSized = `:where(:not(${SIZED_BY_CONTENT_SELECTOR}))`
	let body = `\t${DOCUMENT} { container: ${DOCUMENT_CONTAINER} / inline-size; }\n`
	for (const host of [
		...hostsFor(notSized, COLLAPSE_CLASS_SELECTOR),
		...hostsFor(`${notSized}${OUTSIDE_DOCUMENTS}`, SWAP_CLASS_SELECTOR),
		`${BLEEDS_FROM_DOCUMENT}:has(${COLLAPSE_CLASS_SELECTOR})`,
	])
		body += `\t${host} { container-type: inline-size; }\n`
	for (const { name, value } of collapseThresholds) {
		body += `\t@container (width <= ${value}) {\n`
		body += stackRules(name, `:where(:not(${BLEEDS_FROM_DOCUMENT}))`)
		body += '\t}\n'
		body += `\t@container sf-bleed-area (width <= ${value}) {\n`
		body += stackRules(name, `:where(${BLEEDS_FROM_DOCUMENT})`)
		body += '\t}\n'
	}
	// Written after the layout primitives, so it wins over their display on the same element.
	// One selector per class, not :is(…): the browser files a rule under its class and tries it
	// only on elements that have it, while an :is() list is tried on every element.
	for (const band of bands) {
		const each = (selector: (hidden: string) => string) =>
			band.hidden.map((hidden) => `\t\t${selector(hidden)}`).join(',\n')
		body += `\t@container ${band.condition} {\n`
		body += `${each((hidden) => `${hidden}${OUTSIDE_DOCUMENTS}`)} { display: none; }\n`
		body += '\t}\n'
		body += `\t@container ${DOCUMENT_CONTAINER} ${band.condition} {\n`
		body += `${each((hidden) => `:where(${DOCUMENT}) ${hidden}`)} { display: none; }\n`
		body += '\t}\n'
	}
	return `@layer sl-layout {\n${body}}\n`
}

// The layouts that are containers for what's inside them. A popover is laid out on its own (the
// top layer), wherever it sits in the page: what's inside one doesn't make the boxes around it
// containers — a toolbar row holding a closed panel would otherwise be 0 wide — and inside it,
// layouts are containers as usual. Except a menu that's a direct child of its scroll area
// (SfPopover holds its content in one): it's as wide as its items, so as a container it would be
// 0 wide; its items query the next box out (the editor's "⋯" shows Code view by its bar's width).
// Anything else there is a container as usual: the block settings panel, with a width of its own,
// stacks its rows by that width. Only a direct child: a menu wrapped in a box with a width queries
// that width. Nor a box placed over another and aligned sideways (sl-over): as wide as its
// content, it would be 0 wide too. One held to both sides is as wide as its box and is a
// container as usual.
const PLACED_SIDEWAYS = '.sl-over:is(.sl-align-x-start, .sl-align-x-center, .sl-align-x-end)'
function hostsFor(scope: string, inside: string): string[] {
	const host = `:is(${COLLAPSE_HOST_SELECTOR})${scope}:where(:not(${PLACED_SIDEWAYS}))`
	return [
		`${host}:where(:not([popover] *)):has(:is(${inside}):not([popover] *))`,
		`[popover] ${host}:where(:not([popover] > .sl-scroll-y > menu)):has(${inside})`,
	]
}

function emitEditorLayer(b: Buckets): string {
	if (b.palette.length === 0 && b.seeThrough.length === 0) return ''

	const byFamily = new Map<string, BucketEntry[]>()
	for (const e of b.palette) {
		const fam = familyOf(e.suffix)
		const list = byFamily.get(fam)
		if (list) list.push(e)
		else byFamily.set(fam, [e])
	}

	const familyTitles: Record<string, string> = {
		primary: 'Primary palette',
		surface: 'Surface palette',
		fg_primary: 'Semantic — fg_primary',
		fg_inverted: 'Semantic — fg_inverted',
		border_color: 'Semantic — border_color',
		surface_page: 'Semantic — surface_page',
		shadow: 'Semantic — shadow',
		danger: 'Semantic — danger',
	}
	const knownOrder = [
		'primary',
		'surface',
		'fg_primary',
		'fg_inverted',
		'border_color',
		'surface_page',
		'shadow',
		'danger',
	]
	const familyOrder = [
		...knownOrder.filter((f) => byFamily.has(f)),
		...[...byFamily.keys()].filter((f) => !knownOrder.includes(f)).sort(),
	]

	// Each colour class draws its colour at its alpha class's pair property, which it resets to the
	// colour's own alpha, so the alpha class wins in either order.
	const colour = CLASS_FAMILIES.colour.classes
	const seeThrough = CLASS_FAMILIES.seeThrough.classes
	// What each kind's colour class sets: a shadow's colour can't set `box-shadow`, which needs the
	// shape too, so it sets its pair property for the shadow class to read.
	const colourSets = {
		background: 'background-color',
		words: 'color',
		border: 'border-color',
		shadow: colour.shadow.pairProperty,
	} satisfies Record<ColourKind, string>
	const pairs = COLOUR_KINDS.map((key) => ({
		kind: colour[key],
		sets: colourSets[key],
		alpha: seeThrough[key],
	}))
	const sections: string[] = []
	for (const fam of familyOrder) {
		const items = byFamily.get(fam)
		if (!items) continue
		let s = section(familyTitles[fam] ?? fam)
		for (const { kind, sets, alpha } of pairs)
			for (const e of items)
				s += `\t.${kind.prefix}${e.suffix} { ${alpha.pairProperty}: ${e.alpha}; ${sets}: rgb(var(${e.name}) / var(${alpha.pairProperty})); }\n`
		sections.push(s)
	}

	if (b.seeThrough.length) {
		let s = section('Alpha pairings — last so they override the reset')
		for (const kind of Object.values(seeThrough))
			for (const e of b.seeThrough)
				s += `\t.${kind.prefix}${e.step} { ${kind.pairProperty}: var(${e.name}); }\n`
		sections.push(s)
	}

	const header =
		'/* Editor-pairing classes — see docs/design-system/essentials/colour.md "Pair properties". */\n'
	return `${header}@layer sf-utility {\n${sections.join('\n')}}\n`
}
