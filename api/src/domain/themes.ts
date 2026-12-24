import { eq } from 'drizzle-orm'
import semver from 'semver'
import type { Db } from '../db.js'
import { enabledThemes, themeReleases, themes } from '../schemas/theme.js'
import { ConflictError, NotFoundError, ValidationError } from './errors.js'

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

// The list is written in one query, and D1 takes at most 100 values: three a theme.
const MAX_ENABLED_THEMES = 33

// Replaces the whole enabled list, in one batch: the first release is the main theme's. Positions
// come from the order sent. Each release must be installed, and one a theme; two themes that are on
// can't share a class, as the class decides where a theme applies. The main theme needs one too: it
// applies to the whole page and inside its class. A child theme needs its parent on before it: it
// reads the parent's parts, and its look is mostly the parent's rules, which apply only inside the
// parent's area, so a child first would lose nearly all of it. So the main theme never has a
// parent; a site dark by default keeps Root first and puts Dark's class on the page. The parent's
// release that's on must be one the child works with (its file's `parent.versions`), as the child
// reads the parent's parts and made properties by name.
export async function setEnabledThemes(db: Db, releaseIds: readonly string[]): Promise<void> {
	const list = await enabledListOf(db, releaseIds)
	await db.batch([db.delete(enabledThemes), db.insert(enabledThemes).values(list)])
}

/** The enabled list's rows for these releases, in order, once every rule above holds. */
export async function enabledListOf(db: Db, releaseIds: readonly string[]) {
	if (releaseIds.length === 0) throw new ValidationError('At least one theme must be enabled')
	if (releaseIds.length > MAX_ENABLED_THEMES)
		throw new ValidationError(`At most ${MAX_ENABLED_THEMES} themes can be enabled`)
	if (new Set(releaseIds).size !== releaseIds.length)
		throw new ValidationError('A release is listed more than once')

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
	const nameOf = (themeId: string) =>
		installed.find((release) => release.themeId === themeId)?.name ?? themeId
	const classes = new Set<string>()
	// The release that's on of each theme before this one.
	const on = new Map<string, (typeof installed)[number]>()
	return releaseIds.map((id, position) => {
		const release = byId.get(id)
		if (release === undefined) throw new NotFoundError(`Release ${id} not found`)
		const { themeId, name, version, activationClass, parentThemeId, parentVersions } = release
		const twin = on.get(themeId)
		if (twin)
			throw new ValidationError(
				`Two releases of ${name} are listed, ${twin.version} and ${version}: one a theme is on`,
			)
		if (activationClass === null) throw new ValidationError(`${name} ${version} has no class`)
		if (classes.has(activationClass))
			throw new ConflictError(`Two enabled themes have the class "${activationClass}"`)
		classes.add(activationClass)
		if (parentThemeId !== null) {
			const parentOn = on.get(parentThemeId)
			if (!parentOn)
				throw new ValidationError(
					`${name} needs its parent, ${nameOf(parentThemeId)}, enabled before it`,
				)
			if (parentVersions === null || !semver.satisfies(parentOn.version, parentVersions))
				throw new ValidationError(
					`${name} ${version} works with ${parentOn.name} ${parentVersions ?? 'in no version'}, not ${parentOn.version}`,
				)
		}
		on.set(themeId, release)
		return { themeId, releaseId: id, position }
	})
}
