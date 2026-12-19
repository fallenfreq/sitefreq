import { asc } from 'drizzle-orm'
import { z } from 'zod'
import { type Db, databaseError } from '../db.js'
import { collapseThresholds } from '../schemas/layout.js'
import { siteDesign, stylesheetPieces } from '../schemas/siteDesign.js'
import { enabledThemes } from '../schemas/theme.js'
import { listCollapseThresholds } from './collapseThresholds.js'
import { ConflictError } from './errors.js'
import type { SiteDesign } from './generateCss.js'
import { cutIntoPieces, stylesheetHash } from './storedStylesheet.js'
import type { BuiltStylesheet, StylesheetBuildInput } from './stylesheetBuilder.js'
import { readThemeFiles, readThemeRows } from './themeRead.js'
import { type EnabledToken, enabledToken } from './themeTokens.js'
import { listEnabledThemes } from './themes.js'

// The site's design read from the tables, as the stylesheet is built from it, and the stored
// stylesheet.

export async function readSiteDesign(db: Db): Promise<SiteDesign> {
	const [enabled, widths] = await Promise.all([listEnabledThemes(db), listCollapseThresholds(db)])
	const files = await readThemeFiles(
		db,
		enabled.map(({ id }) => id),
	)
	return { themes: files, collapseThresholds: widths }
}

// The tokens the enabled themes set, as stored with the stylesheet (enabledTokensOf builds them),
// so a request never reads the themes; none while no stylesheet is stored.
export async function listEnabledTokens(db: Db): Promise<EnabledToken[]> {
	const record = await db.select({ tokens: siteDesign.enabledTokens }).from(siteDesign).get()
	return record?.tokens ? z.array(enabledToken).parse(JSON.parse(record.tokens)) : []
}

// The stored stylesheet and its hash, or null while none is stored. One batch, so a save can't
// land between the reads and pair one stylesheet's hash with another's pieces.
export async function readStoredStylesheet(db: Db): Promise<{ css: string; hash: string } | null> {
	const [records, pieces] = await db.batch([
		db.select({ hash: siteDesign.stylesheetHash }).from(siteDesign),
		db
			.select({ css: stylesheetPieces.css })
			.from(stylesheetPieces)
			.orderBy(asc(stylesheetPieces.position)),
	])
	const hash = records[0]?.hash
	if (!hash || pieces.length === 0) return null
	return { css: pieces.map(({ css }) => css).join(''), hash }
}

// ─── The rebuild after an update ─────────────────────────────────────────

/** What an admin's browser rebuilds the stylesheet from, and the design's version it was read at. */
export interface DesignForRebuild {
	version: number
	input: StylesheetBuildInput
}

// The design, unless the stored stylesheet was built by the build with this stamp (then null). The
// version is read first, with the list and the widths: a save landing before the themes' rows are
// read makes them newer than the version, and storing is then refused (the design record's
// trigger), never stored as built from it.
export async function readDesignForRebuild(
	db: Db,
	buildStamp: string,
): Promise<DesignForRebuild | null> {
	const [records, enabled, widths] = await db.batch([
		db
			.select({ version: siteDesign.version, stamp: siteDesign.stylesheetStamp })
			.from(siteDesign),
		db
			.select({ id: enabledThemes.themeId })
			.from(enabledThemes)
			.orderBy(asc(enabledThemes.position)),
		db.select().from(collapseThresholds),
	])
	const record = records[0]
	if (!record) throw new Error('The design record is missing')
	if (record.stamp === buildStamp) return null
	const themeIds = enabled.map(({ id }) => id)
	return {
		version: record.version,
		input: {
			themeIds,
			themeRows: await readThemeRows(db, themeIds),
			collapseThresholds: widths,
		},
	}
}

// What the design record's trigger says when it refuses a save (its migration,
// `…_site_design_saves_in_order`).
const DESIGN_MOVED_ON = 'The design was saved somewhere else after you opened it'

/** A stylesheet and its token list, built from the design at `madeFromVersion` by the build with
 * `stamp`, to store. */
export interface StylesheetSave extends BuiltStylesheet {
	madeFromVersion: number
	savedFrom: string
	stamp: string
}

// Stores a stylesheet, with its token list, as a design save: the record moves to the next version
// first, so the trigger refuses it if the design changed since it was read, and the batch stores
// nothing.
export async function storeStylesheet(db: Db, built: StylesheetSave): Promise<void> {
	const pieces = cutIntoPieces(built.css)
	const hash = await stylesheetHash(built.css)
	try {
		await db.batch([
			db.update(siteDesign).set({
				version: built.madeFromVersion + 1,
				madeFromVersion: built.madeFromVersion,
				savedFrom: built.savedFrom,
				stylesheetStamp: built.stamp,
				stylesheetHash: hash,
				enabledTokens: JSON.stringify(built.enabledTokens),
			}),
			db.delete(stylesheetPieces),
			// One piece a statement: whether D1 counts a bound value towards a statement's size
			// isn't documented (T-201's "One stylesheet per site, stored in D1").
			...pieces.map((css, position) => db.insert(stylesheetPieces).values({ position, css })),
		])
	} catch (error) {
		const cause = databaseError(error)
		if (cause instanceof Error && cause.message.includes(DESIGN_MOVED_ON))
			throw new ConflictError(DESIGN_MOVED_ON)
		throw error
	}
}
