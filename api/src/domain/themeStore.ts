// What an install reads of a site's themes, and the one way a theme's release is stored (T-180)
// or deleted (T-232): as one design save, whole or not at all. The checks come first, in an admin's browser or a
// command (themeInstall.ts); here the database's keys hold the rows' structure.
import { eq } from 'drizzle-orm'
import { type Db, databaseError, insertsOf, writeTogether } from '../db.js'
import { siteDesign } from '../schemas/siteDesign.js'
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
import { deleteRefusal, isLastRelease } from './enabledList.js'
import { ValidationError } from './errors.js'
import { type DesignSave, saveDesign } from './siteDesign.js'
import type { InstallState } from './themeInstall.js'
import type { ThemeRows } from './themeRows.js'
import { installedReleases, listEnabledThemes } from './themes.js'

/** The design's version, and a theme as it's installed. One batch, so the version is the one its
 * releases were read at: a save made from it is refused if the design changed since. */
export async function readInstallState(db: Db, themeId: string): Promise<InstallState> {
	const [records, [theme], releases] = await db.batch([
		db.select({ version: siteDesign.version }).from(siteDesign),
		db
			.select({ author: themes.author, parentThemeId: themes.parentThemeId })
			.from(themes)
			.where(eq(themes.id, themeId)),
		db
			.select({
				id: themeReleases.id,
				version: themeReleases.version,
				name: themeReleases.name,
				activationClass: themeReleases.activationClass,
			})
			.from(themeReleases)
			.where(eq(themeReleases.themeId, themeId)),
	])
	const [record] = records
	if (!record) throw new Error('The design record is missing')
	return { version: record.version, ...(theme ? { theme: { ...theme, releases } } : {}) }
}

/** One release's rows as they're sent to be stored. The ones that carry their theme's or release's
 * id are given it here, so none can be stored onto another's. */
export interface ThemeReleaseRows extends Omit<
	ThemeRows,
	'releaseRows' | 'partRows' | 'ruleRows' | 'settingRows'
> {
	releaseRows: Omit<ThemeRows['releaseRows'][number], 'themeId'>[]
	partRows: Omit<ThemeRows['partRows'][number], 'releaseId'>[]
	ruleRows: Omit<ThemeRows['ruleRows'][number], 'releaseId'>[]
	settingRows: Omit<ThemeRows['settingRows'][number], 'releaseId'>[]
}

// How D1 says a batch is over one of its limits: a statement's or a value's size (SQLite's own
// words), or its time, processor or memory (D1's "List of D1_ERRORs"). Not that it's overloaded,
// which is about other requests.
const OVER_A_LIMIT =
	/SQLITE_TOOBIG|string or blob too big|statement too long|exceeded timeout|exceeded its (?:CPU time|memory) limit/

/** Stores a theme's release, off, as a design save made from the version it was checked against.
 * The theme's own row stays as it was first installed. The stored stylesheet and its stamp stay
 * too, as a theme that's off writes nothing. */
export async function storeThemeRelease(
	db: Db,
	{
		rows,
		madeFromVersion,
		savedFrom,
	}: { rows: ThemeReleaseRows } & Pick<DesignSave, 'madeFromVersion' | 'savedFrom'>,
): Promise<void> {
	const [theme, ...otherThemes] = rows.themeRows
	const [release, ...otherReleases] = rows.releaseRows
	if (!theme || !release || otherThemes.length > 0 || otherReleases.length > 0)
		throw new ValidationError('An install stores one release of one theme')
	const ofRelease = <Row>(row: Row) => ({ ...row, releaseId: release.id })
	try {
		await saveDesign(() =>
			writeTogether(db, [
				db
					.update(siteDesign)
					.set({ version: madeFromVersion + 1, madeFromVersion, savedFrom }),
				db.insert(themes).values(theme).onConflictDoNothing(),
				// Never an upsert: storing the same release again fails instead of writing into it.
				db.insert(themeReleases).values({ ...release, themeId: theme.id }),
				...insertsOf(db, parts, rows.partRows.map(ofRelease)),
				...insertsOf(db, themeRules, rows.ruleRows.map(ofRelease)),
				...insertsOf(db, themeRuleClasses, rows.classRows),
				...insertsOf(db, themeSettings, rows.settingRows.map(ofRelease)),
				...insertsOf(db, settingPartReads, rows.partReads),
				...insertsOf(db, settingParentPartReads, rows.parentPartReads),
				...insertsOf(db, settingTokenReads, rows.tokenReads),
				...insertsOf(db, settingSpecPartReads, rows.specPartReads),
				...insertsOf(db, madePropertyShapes, rows.madeRows),
				...insertsOf(db, parentMadePropertyShapes, rows.parentMadeRows),
			]),
		)
	} catch (error) {
		const cause = databaseError(error)
		if (cause instanceof Error && OVER_A_LIMIT.test(cause.message))
			throw new ValidationError(
				'This theme is too large to install: a theme is stored whole, in one save',
			)
		throw error
	}
}

/** Deletes a release that's off, and its theme with its last one, as a design save. One that isn't
 * there is left: sent again after a lost answer, it's gone already. The stored stylesheet and its stamp
 * stay, as a theme that's off writes nothing. */
export async function deleteThemeRelease(
	db: Db,
	{
		releaseId,
		madeFromVersion,
		savedFrom,
	}: { releaseId: string } & Pick<DesignSave, 'madeFromVersion' | 'savedFrom'>,
): Promise<void> {
	const [releases, enabled] = await Promise.all([installedReleases(db), listEnabledThemes(db)])
	const release = releases.find(({ id }) => id === releaseId)
	if (!release) return
	const refusal = deleteRefusal(release, enabled, releases)
	if (refusal !== undefined) throw new ValidationError(refusal)
	await saveDesign(() =>
		db.batch([
			db.update(siteDesign).set({ version: madeFromVersion + 1, madeFromVersion, savedFrom }),
			isLastRelease(release, releases)
				? db.delete(themes).where(eq(themes.id, release.themeId))
				: db.delete(themeReleases).where(eq(themeReleases.id, releaseId)),
		]),
	)
}
