// Releases read from T-185's tables: their plain rows, in one batch, for themePieces
// (themePieces.ts) to read into each release's pieces, here or in an admin's browser. Each table's
// rows are picked by release, through the rows they hang off; what a row names is found in code.
import { getColumns, inArray } from 'drizzle-orm'
import type { Db } from '../db.js'
import {
	madePropertyShapes,
	parentMadePropertyShapes,
	parts,
	settingParentPartReads,
	settingPartReads,
	settingSpecPartReads,
	settingTokenReads,
	themeReleases,
	themeRuleClasses,
	themeRules,
	themeSettings,
	themes,
} from '../schemas/theme.js'
import type { ThemeRows } from './themeRows.js'

// What a theme file isn't made from stays out of the rows.
const { createdAt: _themeMade, ...themeColumns } = getColumns(themes)
const { fileHash: _hash, createdAt: _releaseMade, ...releaseColumns } = getColumns(themeReleases)

export async function readThemeRows(db: Db, releaseIds: readonly string[]): Promise<ThemeRows> {
	const ids = [...releaseIds]
	const rulesOf = () =>
		db.select({ id: themeRules.id }).from(themeRules).where(inArray(themeRules.releaseId, ids))
	const settingsOf = () =>
		db
			.select({ id: themeSettings.id })
			.from(themeSettings)
			.where(inArray(themeSettings.releaseId, ids))
	const [
		themeRows,
		releaseRows,
		partRows,
		ruleRows,
		classRows,
		settingRows,
		madeRows,
		parentMadeRows,
		partReads,
		parentPartReads,
		tokenReads,
		specPartReads,
	] = await db.batch([
		db
			.select(themeColumns)
			.from(themes)
			.where(
				inArray(
					themes.id,
					db
						.select({ id: themeReleases.themeId })
						.from(themeReleases)
						.where(inArray(themeReleases.id, ids)),
				),
			),
		db.select(releaseColumns).from(themeReleases).where(inArray(themeReleases.id, ids)),
		db.select().from(parts).where(inArray(parts.releaseId, ids)),
		db.select().from(themeRules).where(inArray(themeRules.releaseId, ids)),
		db.select().from(themeRuleClasses).where(inArray(themeRuleClasses.ruleId, rulesOf())),
		db.select().from(themeSettings).where(inArray(themeSettings.releaseId, ids)),
		db.select().from(madePropertyShapes).where(inArray(madePropertyShapes.ruleId, rulesOf())),
		db
			.select()
			.from(parentMadePropertyShapes)
			.where(inArray(parentMadePropertyShapes.ruleId, rulesOf())),
		db.select().from(settingPartReads).where(inArray(settingPartReads.settingId, settingsOf())),
		db
			.select()
			.from(settingParentPartReads)
			.where(inArray(settingParentPartReads.settingId, settingsOf())),
		db
			.select()
			.from(settingTokenReads)
			.where(inArray(settingTokenReads.settingId, settingsOf())),
		db
			.select()
			.from(settingSpecPartReads)
			.where(inArray(settingSpecPartReads.settingId, settingsOf())),
	])
	return {
		themeRows,
		releaseRows,
		partRows,
		ruleRows,
		classRows,
		settingRows,
		madeRows,
		parentMadeRows,
		partReads,
		parentPartReads,
		tokenReads,
		specPartReads,
	}
}
