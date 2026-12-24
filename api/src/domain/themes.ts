import { eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { enabledThemes, themeReleases, themes } from '../schemas/theme.js'
import { listRefusal } from './enabledList.js'
import { NotFoundError, ValidationError } from './errors.js'

// The releases whose CSS is written, in order: the first is the main theme's.
export async function listEnabledThemes(db: Db) {
	return db
		.select({
			releaseId: themeReleases.id,
			themeId: themeReleases.themeId,
			version: themeReleases.version,
			activationClass: themeReleases.activationClass,
		})
		.from(enabledThemes)
		.innerJoin(themeReleases, eq(themeReleases.id, enabledThemes.releaseId))
		.orderBy(enabledThemes.position)
}

// Replaces the whole enabled list, in one batch, in the order sent (enabledList.ts has its rules).
export async function setEnabledThemes(db: Db, releaseIds: readonly string[]): Promise<void> {
	const list = await enabledListOf(db, releaseIds)
	await db.batch([db.delete(enabledThemes), db.insert(enabledThemes).values(list)])
}

/** The enabled list's rows for these releases, in order, once each is installed and the list's rules
 * hold. */
export async function enabledListOf(db: Db, releaseIds: readonly string[]) {
	const installed = await db
		.select({
			id: themeReleases.id,
			themeId: themeReleases.themeId,
			version: themeReleases.version,
			name: themeReleases.name,
			activationClass: themeReleases.activationClass,
			parentThemeId: themes.parentThemeId,
			parentVersions: themeReleases.parentVersions,
		})
		.from(themeReleases)
		.innerJoin(themes, eq(themes.id, themeReleases.themeId))
	const byId = new Map(installed.map((release) => [release.id, release]))
	const list = releaseIds.map((id) => {
		const release = byId.get(id)
		if (release === undefined) throw new NotFoundError(`Release ${id} not found`)
		return release
	})
	const refusal = listRefusal(list, installed)
	if (refusal !== undefined) throw new ValidationError(refusal)
	return list.map(({ id, themeId }, position) => ({ themeId, releaseId: id, position }))
}
