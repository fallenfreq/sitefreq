import { count, max } from 'drizzle-orm'
import type { Db } from '../db.js'
import { collapseThresholds } from '../schemas/layout.js'
import {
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
import { listCollapseThresholds } from './collapseThresholds.js'
import { type SiteDesign, emitStylesheet } from './generateCss.js'
import { readThemeFiles } from './themeRead.js'
import { listEnabledThemes } from './themes.js'

// The site's design read from the tables, as the stylesheet is built from it. `getStylesheet`
// builds it with an in-isolate memo keyed by `themeSignature`, a cheap aggregate query that
// changes whenever themes, tokens, rules, vocabulary or collapse widths do.

export async function readSiteDesign(db: Db): Promise<SiteDesign> {
	const [enabled, widths] = await Promise.all([listEnabledThemes(db), listCollapseThresholds(db)])
	const files = await readThemeFiles(
		db,
		enabled.map(({ id }) => id),
	)
	return { themes: files, collapseThresholds: widths }
}

export interface CachedCss {
	css: string
	etag: string
}

let cache: { signature: string; result: CachedCss } | null = null

export async function getStylesheet(db: Db): Promise<CachedCss> {
	const signature = await themeSignature(db)
	if (cache && cache.signature === signature) return cache.result
	const css = emitStylesheet(await readSiteDesign(db))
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
// their latest `updated_at` (an edit). The enabled themes give their ids in order, as a reorder
// changes no count.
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
