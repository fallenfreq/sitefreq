// A theme file's release written into T-185's tables, as one batch: its theme, the release with
// its file hash, and the release's rows (themeRows.ts), in the order the keys allow.
//
// Only what the seed needs: the file's schema and the database's keys are its checks. Installing
// a theme from anyone, with every check before the batch (names that resolve, types, limits, a
// theme's author), is T-180's.
import { type Db, insertsOf, writeTogether } from '../db.js'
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
import type { ThemeFile } from './themeFile.js'
import { themeReleaseOf } from './themeRelease.js'

/** Writes the file's release and returns its id. A theme already installed keeps its row. */
export async function loadThemeFile(db: Db, file: ThemeFile): Promise<string> {
	const { rows, fileHash } = await themeReleaseOf(file)
	const [release] = rows.releaseRows
	if (!release) throw new Error('A file makes one release')

	await writeTogether(db, [
		db.insert(themes).values(rows.themeRows).onConflictDoNothing(),
		db.insert(themeReleases).values({ ...release, fileHash }),
		...insertsOf(db, parts, rows.partRows),
		...insertsOf(db, themeRules, rows.ruleRows),
		...insertsOf(db, themeRuleClasses, rows.classRows),
		...insertsOf(db, themeSettings, rows.settingRows),
		...insertsOf(db, settingPartReads, rows.partReads),
		...insertsOf(db, settingParentPartReads, rows.parentPartReads),
		...insertsOf(db, settingTokenReads, rows.tokenReads),
		...insertsOf(db, settingSpecPartReads, rows.specPartReads),
		...insertsOf(db, madePropertyShapes, rows.madeRows),
		...insertsOf(db, parentMadePropertyShapes, rows.parentMadeRows),
	])
	return release.id
}
