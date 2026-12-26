import { eq } from 'drizzle-orm'
import { type Db, writeTogether } from '../db.js'
import { MODES, enabledThemes, modeThemes, themeReleases, themes } from '../schemas/theme.js'
import {
	type ModeThemes,
	isSameModes,
	listRefusal,
	modesThatHold,
	themesForModes,
} from './enabledList.js'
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

/** The rows of the light and the dark theme, for `modesOf`. To run alone or in a batch. */
export const listModeThemes = (db: Db) => db.select().from(modeThemes)

export const modesOf = (rows: (typeof modeThemes.$inferSelect)[]): ModeThemes =>
	Object.fromEntries(rows.map(({ mode, themeId }) => [mode, themeId]))

/** The themes a person can pick as their own light or dark one: those the site's could be, by class and
 * name, in order. */
export async function listPickable(db: Db): Promise<{ class: string; name: string }[]> {
	const [on, installed] = await db.batch([listEnabledThemes(db), installedReleases(db)])
	return themesForModes(on, installed).flatMap((id) => {
		const release = on.find(({ themeId }) => themeId === id)
		const name = installed.find((other) => other.id === release?.releaseId)?.name
		const themeClass = release?.activationClass
		return themeClass && name !== undefined ? [{ class: themeClass, name }] : []
	})
}

/** Which themes are on, by release, in order, and the light and the dark one among them. */
export interface EnabledChoice {
	releaseIds: readonly string[]
	modes: ModeThemes
}

// Replaces the whole enabled list, with the light and the dark theme, in one batch (enabledList.ts has
// the rules).
export async function setEnabledThemes(db: Db, choice: EnabledChoice): Promise<void> {
	await writeTogether(db, enabledListWrites(db, await enabledRowsOf(db, choice)))
}

/** The writes that replace the enabled list, and the light and the dark theme, with these rows, for a
 * batch. */
export const enabledListWrites = (
	db: Db,
	{ enabled, modes }: Awaited<ReturnType<typeof enabledRowsOf>>,
) => [
	db.delete(modeThemes),
	db.delete(enabledThemes),
	db.insert(enabledThemes).values(enabled),
	...(modes.length > 0 ? [db.insert(modeThemes).values(modes)] : []),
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

/** The rows of the enabled list, and of the light and the dark theme, once each release is installed
 * and the rules hold. */
export async function enabledRowsOf(db: Db, { releaseIds, modes }: EnabledChoice) {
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
	if (!isSameModes(modes, modesThatHold({ list, modes }, installed)))
		throw new ValidationError(
			"The site's light and dark themes are two that are on: the main theme, or built on it",
		)
	return {
		enabled: list.map(({ id, themeId }, position) => ({ themeId, releaseId: id, position })),
		modes: MODES.flatMap((mode) => {
			const themeId = modes[mode]
			return themeId === undefined ? [] : [{ mode, themeId }]
		}),
	}
}
