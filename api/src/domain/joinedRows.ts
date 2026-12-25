// Plain code, in a file of its own: an admin's browser joins rows before it loads the builder.
import type { ThemeRows } from './themeRows.js'

/** The rows of several releases as one set, as the build reads them. */
export const joinedRows = (each: readonly ThemeRows[]): ThemeRows => ({
	themeRows: each.flatMap((rows) => rows.themeRows),
	releaseRows: each.flatMap((rows) => rows.releaseRows),
	partRows: each.flatMap((rows) => rows.partRows),
	ruleRows: each.flatMap((rows) => rows.ruleRows),
	classRows: each.flatMap((rows) => rows.classRows),
	settingRows: each.flatMap((rows) => rows.settingRows),
	madeRows: each.flatMap((rows) => rows.madeRows),
	parentMadeRows: each.flatMap((rows) => rows.parentMadeRows),
	partReads: each.flatMap((rows) => rows.partReads),
	parentPartReads: each.flatMap((rows) => rows.parentPartReads),
	tokenReads: each.flatMap((rows) => rows.tokenReads),
	specPartReads: each.flatMap((rows) => rows.specPartReads),
})
