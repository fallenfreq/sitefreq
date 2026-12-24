import { createSelectSchema } from 'drizzle-orm/zod'
import { z } from 'zod'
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
} from '../../schemas/theme.js'

// A release's rows as an install sends them: each table's columns, their types and lengths from
// the table. The columns the server fills are left out, and dropped when sent: when a row was made,
// and the theme's and release's ids on the rows that carry them (storeThemeRelease gives them).

const theme = createSelectSchema(themes).omit({ createdAt: true })
const release = createSelectSchema(themeReleases)
export const themeId = theme.shape.id
export const releaseId = release.shape.id

// About four times Root's (558 KB), the largest there is: a limit against a broken or hostile
// request.
const MOST_BYTES = 2_000_000
const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length

export const themeReleaseRows = z
	.object({
		themeRows: z.array(theme).length(1),
		releaseRows: z.array(release.omit({ createdAt: true, themeId: true })).length(1),
		partRows: z.array(createSelectSchema(parts).omit({ releaseId: true })),
		ruleRows: z.array(createSelectSchema(themeRules).omit({ releaseId: true })),
		classRows: z.array(createSelectSchema(themeRuleClasses)),
		settingRows: z.array(createSelectSchema(themeSettings).omit({ releaseId: true })),
		madeRows: z.array(createSelectSchema(madePropertyShapes)),
		parentMadeRows: z.array(createSelectSchema(parentMadePropertyShapes)),
		partReads: z.array(createSelectSchema(settingPartReads)),
		parentPartReads: z.array(createSelectSchema(settingParentPartReads)),
		tokenReads: z.array(createSelectSchema(settingTokenReads)),
		specPartReads: z.array(createSelectSchema(settingSpecPartReads)),
	})
	.refine((rows) => bytesOf(rows) <= MOST_BYTES, {
		error: `This theme is too large to install: at most ${MOST_BYTES / 1_000_000} MB is sent`,
	})
