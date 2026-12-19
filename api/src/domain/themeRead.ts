// Themes read from T-185's tables: their rows, in one batch, for themeFilesFromRows (themeRows.ts)
// to put back together as their theme files, here or in an admin's browser.
import { eq, inArray } from 'drizzle-orm'
import type { Db } from '../db.js'
import {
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
import type { ThemeFile } from './themeFile.js'
import { themeFilesFromRows } from './themeRows.js'

// The themes whose ids are given, whole, as their theme files.
export async function readThemeFiles(db: Db, themeIds: readonly string[]): Promise<ThemeFile[]> {
	if (themeIds.length === 0) return []
	return themeFilesFromRows(await readThemeRows(db, themeIds), themeIds)
}

/** The rows of the themes whose ids are given: everything their theme files are made from. */
export type ThemeRows = Awaited<ReturnType<typeof readThemeRows>>

export async function readThemeRows(db: Db, themeIds: readonly string[]) {
	const ids = [...themeIds]
	const [
		themeRows,
		partRows,
		ruleRows,
		classRows,
		settingRows,
		madeRows,
		partReads,
		tokenReads,
		specPartReads,
	] = await db.batch([
		db.select().from(themes).where(inArray(themes.id, ids)),
		db.select().from(parts).where(inArray(parts.themeId, ids)),
		db.select().from(themeRules).where(inArray(themeRules.themeId, ids)),
		db
			.select({
				ruleId: themeRuleClasses.ruleId,
				wornBy: themeRuleClasses.wornBy,
				className: themeRuleClasses.className,
			})
			.from(themeRuleClasses)
			.innerJoin(themeRules, eq(themeRules.id, themeRuleClasses.ruleId))
			.where(inArray(themeRules.themeId, ids)),
		// Each setting with the part it sets, which may be its parent's. The part's theme is
		// named apart from the setting's (docs/database.md, "How we use it").
		db
			.select({
				setting: themeSettings,
				partName: parts.name,
				partThemeId: parts.themeId.as('part_theme_id'),
			})
			.from(themeSettings)
			.leftJoin(parts, eq(parts.id, themeSettings.partId))
			.where(inArray(themeSettings.themeId, ids)),
		db
			.select({
				ruleId: madePropertyShapes.ruleId,
				property: madePropertyShapes.property,
			})
			.from(madePropertyShapes)
			.innerJoin(themeRules, eq(themeRules.id, madePropertyShapes.ruleId))
			.where(inArray(themeRules.themeId, ids)),
		db
			.select({
				settingId: settingPartReads.settingId,
				number: settingPartReads.number,
				partId: settingPartReads.partId,
				partName: parts.name,
				partThemeId: parts.themeId,
			})
			.from(settingPartReads)
			.innerJoin(parts, eq(parts.id, settingPartReads.partId))
			.innerJoin(themeSettings, eq(themeSettings.id, settingPartReads.settingId))
			.where(inArray(themeSettings.themeId, ids)),
		db
			.select({
				settingId: settingTokenReads.settingId,
				number: settingTokenReads.number,
				tokenName: settingTokenReads.tokenName,
			})
			.from(settingTokenReads)
			.innerJoin(themeSettings, eq(themeSettings.id, settingTokenReads.settingId))
			.where(inArray(themeSettings.themeId, ids)),
		db
			.select({
				settingId: settingSpecPartReads.settingId,
				number: settingSpecPartReads.number,
				specPart: settingSpecPartReads.specPart,
			})
			.from(settingSpecPartReads)
			.innerJoin(themeSettings, eq(themeSettings.id, settingSpecPartReads.settingId))
			.where(inArray(themeSettings.themeId, ids)),
	])
	return {
		themeRows,
		partRows,
		ruleRows,
		classRows,
		settingRows,
		madeRows,
		partReads,
		tokenReads,
		specPartReads,
	}
}
