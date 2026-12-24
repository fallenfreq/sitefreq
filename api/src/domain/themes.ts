import { eq } from 'drizzle-orm'
import { type Db, writeTogether } from '../db.js'
import { enabledThemes, themeReleases, themes } from '../schemas/theme.js'
import { listRefusal } from './enabledList.js'
import { NotFoundError, ValidationError } from './errors.js'

/** The releases whose CSS is written, in order: the first is the main theme's. To run alone or in a
 * batch. */
export const listEnabledThemes = (db: Db) =>
	db
		.select({
			releaseId: themeReleases.id,
			themeId: themeReleases.themeId,
			version: themeReleases.version,
			activationClass: themeReleases.activationClass,
		})
		.from(enabledThemes)
		.innerJoin(themeReleases, eq(themeReleases.id, enabledThemes.releaseId))
		.orderBy(enabledThemes.position)

// Replaces the whole enabled list, in one batch, in the order sent (enabledList.ts has its rules).
export async function setEnabledThemes(db: Db, releaseIds: readonly string[]): Promise<void> {
	await writeTogether(db, enabledListWrites(db, await enabledListOf(db, releaseIds)))
}

/** The writes that replace the enabled list with these rows, for a batch. */
export const enabledListWrites = (db: Db, list: (typeof enabledThemes.$inferInsert)[]) => [
	db.delete(enabledThemes),
	db.insert(enabledThemes).values(list),
]

/** Every installed release, on or off, as the list's rules read it (enabledList.ts), with its row's id
 * and its theme's author; to run alone or in a batch. */
export const installedReleases = (db: Db) =>
	db
		.select({
			id: themeReleases.id,
			themeId: themeReleases.themeId,
			version: themeReleases.version,
			name: themeReleases.name,
			activationClass: themeReleases.activationClass,
			parentThemeId: themes.parentThemeId,
			parentVersions: themeReleases.parentVersions,
			author: themes.author,
		})
		.from(themeReleases)
		.innerJoin(themes, eq(themes.id, themeReleases.themeId))

/** The enabled list's rows for these releases, in order, once each is installed and the list's rules
 * hold. */
export async function enabledListOf(db: Db, releaseIds: readonly string[]) {
	const installed = await installedReleases(db)
	const byId = new Map(installed.map((release) => [release.id, release]))
	const list = releaseIds.map((id) => {
		const release = byId.get(id)
		if (release === undefined)
			throw new NotFoundError("A theme version in this list isn't installed any more")
		return release
	})
	const refusal = listRefusal(list, installed)
	if (refusal !== undefined) throw new ValidationError(refusal)
	return list.map(({ id, themeId }, position) => ({ themeId, releaseId: id, position }))
}
