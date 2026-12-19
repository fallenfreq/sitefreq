// The stylesheet built from the design's rows: plain code, with no database, so an admin's browser
// runs it to rebuild the stylesheet after an update (`@sitefreq/api/stylesheetBuilder`, a file of
// its own that only admins load) as the server or a command could (T-201's "Where it runs is the
// caller's choice").
import type { CollapseThreshold } from '../schemas/layout.js'
import { emitStylesheet } from './generateCss.js'
import type { ThemeRows } from './themeRead.js'
import { themeFilesFromRows } from './themeRows.js'

/** What the stylesheet is built from: the enabled themes in order, their rows, the widths. */
export interface StylesheetBuildInput {
	themeIds: string[]
	themeRows: ThemeRows
	collapseThresholds: CollapseThreshold[]
}

export function buildStylesheet(input: StylesheetBuildInput): string {
	return emitStylesheet({
		themes: themeFilesFromRows(input.themeRows, input.themeIds),
		collapseThresholds: input.collapseThresholds,
	})
}
