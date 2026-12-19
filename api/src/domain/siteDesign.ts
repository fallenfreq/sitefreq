import { asc } from 'drizzle-orm'
import type { Db } from '../db.js'
import { siteDesign, stylesheetPieces } from '../schemas/siteDesign.js'
import { listCollapseThresholds } from './collapseThresholds.js'
import type { SiteDesign } from './generateCss.js'
import { readThemeFiles } from './themeRead.js'
import { listEnabledThemes } from './themes.js'

// The site's design read from the tables, as the stylesheet is built from it.

export async function readSiteDesign(db: Db): Promise<SiteDesign> {
	const [enabled, widths] = await Promise.all([listEnabledThemes(db), listCollapseThresholds(db)])
	const files = await readThemeFiles(
		db,
		enabled.map(({ id }) => id),
	)
	return { themes: files, collapseThresholds: widths }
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
