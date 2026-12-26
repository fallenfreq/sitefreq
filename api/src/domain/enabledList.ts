// The rules of the list of themes that are on, and of the light and the dark one among them, and what
// each change makes. The first theme is the main one. One set of rules: the server refuses a list by
// them, and the themes page asks them what a change would make, so what it offers is what's taken.
//
// Plain code on theme IDs and versions, so an admin's browser runs it too, and a release that isn't
// installed yet (one Sitefreq brings) can be in a list. A refusal is an answer, not an error
// (docs/errors.md).
import semver from 'semver'

/** A theme that's on: which, and at which release. */
export interface EnabledTheme {
	themeId: string
	version: string
}

/** The themes that are on, in order. */
export type EnabledList = readonly EnabledTheme[]

/** Whether two are the same release of the same theme. */
export const isSameRelease = (a: EnabledTheme, b: EnabledTheme): boolean =>
	a.themeId === b.themeId && a.version === b.version

/** Whether two lists have the same themes on, at the same releases, in the same order. */
export const isSameList = (a: EnabledList, b: EnabledList): boolean =>
	a.length === b.length
	&& a.every((theme, at) => {
		const other = b[at]
		return other !== undefined && isSameRelease(theme, other)
	})

/** The themes a site's pages are drawn in, by ID, over the main theme. */
export interface ModeThemes {
	/** The light one; none while it's the main theme. */
	light?: string | undefined
	/** The dark one; none where the site has no dark mode. */
	dark?: string | undefined
}

/** What a site's admin chooses: the themes that are on, and the light and the dark one among them. */
export interface ThemeChoices {
	list: EnabledList
	modes: ModeThemes
}

export const isSameModes = (a: ModeThemes, b: ModeThemes): boolean =>
	a.light === b.light && a.dark === b.dark

export const isSameChoices = (a: ThemeChoices, b: ThemeChoices): boolean =>
	isSameList(a.list, b.list) && isSameModes(a.modes, b.modes)

/** What the rules read of a release. */
export interface ListedRelease extends EnabledTheme {
	name: string
	activationClass: string | null
	parentThemeId: string | null
	parentVersions: string | null
}

// The list is stored in one query, and D1 takes at most 100 values: three a theme.
const MAX_ENABLED_THEMES = 33

const releaseOf = (theme: EnabledTheme, releases: readonly ListedRelease[]) =>
	releases.find((release) => isSameRelease(release, theme))

const nameOf = (themeId: string, releases: readonly ListedRelease[]) =>
	releases.find((release) => release.themeId === themeId)?.name ?? themeId

const worksWith = ({ parentVersions }: ListedRelease, parentVersion: string) =>
	parentVersions !== null && semver.satisfies(parentVersion, parentVersions)

/** Why this list of themes can't be on, in words for an admin; none when it can. */
export function listRefusal(
	list: EnabledList,
	releases: readonly ListedRelease[],
): string | undefined {
	if (list.length === 0) return 'A site needs at least one theme on'
	if (list.length > MAX_ENABLED_THEMES) return `At most ${MAX_ENABLED_THEMES} themes can be on`
	const before: ListedRelease[] = []
	for (const enabled of list) {
		const release = releaseOf(enabled, releases)
		if (!release)
			return `${nameOf(enabled.themeId, releases)} ${enabled.version} isn't installed on this site`
		const refusal = refusalAfter(before, release, releases)
		if (refusal !== undefined) return refusal
		before.push(release)
	}
	return undefined
}

// Why a release can't come after the ones before it.
function refusalAfter(
	before: readonly ListedRelease[],
	release: ListedRelease,
	releases: readonly ListedRelease[],
): string | undefined {
	const { themeId, name, version, activationClass, parentThemeId, parentVersions } = release
	const twin = before.find((other) => other.themeId === themeId)
	if (twin)
		return `${name} is in the list twice, at ${twin.version} and ${version}: a theme is on at one version`
	// The class decides where a theme applies. The main theme needs one too: it applies to the whole
	// page and inside its class.
	if (activationClass === null) return `${name} ${version} has no class, so it can't be on`
	const sameClass = before.find((other) => other.activationClass === activationClass)
	if (sameClass)
		return `${sameClass.name} and ${name} have the same class, ${activationClass}, so only one of them can be on`
	if (parentThemeId === null) return undefined
	// A child reads its parent's parts, and its look is mostly the parent's rules, which apply only
	// inside the parent's area, so a child first would lose nearly all of it. So the main theme never
	// has a parent; a site dark by default keeps Root first and puts Dark's class on the page.
	const parent = before.find((other) => other.themeId === parentThemeId)
	if (!parent)
		return `${name} is built on ${nameOf(parentThemeId, releases)}, which must be on, before it in the list`
	// It reads the parent's parts and made properties by name.
	if (!worksWith(release, parent.version))
		return `${name} ${version} works with ${parent.name} ${parentVersions ?? 'in no version'}, not ${parent.version}`
	return undefined
}

/** Why an installed release can't be deleted while this list is on, in words for an admin; none when it
 * can. A theme goes with its last release. */
export function deleteRefusal(
	enabled: EnabledTheme,
	list: EnabledList,
	releases: readonly ListedRelease[],
): string | undefined {
	const { themeId, version } = enabled
	const name = nameOf(themeId, releases)
	if (list.some((other) => isSameRelease(other, enabled)))
		return `${name} ${version} is on: turn it off, or switch it to another version, first`
	if (!isLastRelease(enabled, releases)) return undefined
	const child = releases.find((release) => release.parentThemeId === themeId)
	return child && `${child.name} is built on ${name}: delete ${child.name} first`
}

/** Whether a release is the only one of its theme installed. */
export const isLastRelease = (
	{ themeId, version }: EnabledTheme,
	releases: readonly ListedRelease[],
): boolean =>
	releases.every((release) => release.themeId !== themeId || release.version === version)

// ─── The light and the dark theme ────────────────────────────────────────

/** The themes a site's pages can be drawn in: the main theme, then those that are on and built on it,
 * in order. The page is always drawn in the main theme, so a theme built on another would miss most
 * of its look, which is its parent's rules. */
export const themesForModes = (list: EnabledList, releases: readonly ListedRelease[]): string[] =>
	list
		.map(({ themeId }) => themeId)
		.filter((id, at, [main]) => at === 0 || parentOf(id, releases) === main)

/** What holds of a light and a dark theme picked, with this list on: one that can't be drawn in goes
 * back to none, and so does a dark one that's the light one too. */
export function modesThatHold(
	{ list, modes }: ThemeChoices,
	releases: readonly ListedRelease[],
): ModeThemes {
	const [main, ...others] = themesForModes(list, releases)
	const light = others.find((id) => id === modes.light)
	const dark = [main, ...others].find((id) => id === modes.dark)
	return { light, dark: dark === (light ?? main) ? undefined : dark }
}

// ─── Changes ─────────────────────────────────────────────────────────────
// Each gives the list it would make, for listRefusal to judge: it may be one that can't be on.

// A theme's newest release that works with the parent that's on; with none that does, or no parent
// on, its newest.
function newestThatWorks(
	themeId: string,
	list: EnabledList,
	releases: readonly ListedRelease[],
): { version: string; works: boolean } | undefined {
	const ofTheme = newestFirst(themeId, releases)
	const [newest] = ofTheme
	if (!newest) return undefined
	const parentOn = list.find((enabled) => enabled.themeId === newest.parentThemeId)
	const working = ofTheme.find(
		(release) =>
			release.parentThemeId === null
			|| (parentOn !== undefined && worksWith(release, parentOn.version)),
	)
	return { version: (working ?? newest).version, works: working !== undefined }
}

export const isOlderVersion = (version: string, than: string): boolean => semver.lt(version, than)

/** A theme's releases, newest first. */
export const newestFirst = <Release extends EnabledTheme>(
	themeId: string,
	releases: readonly Release[],
): Release[] =>
	releases
		.filter((release) => release.themeId === themeId)
		.toSorted((a, b) => semver.rcompare(a.version, b.version))

/** A theme's newest release, if it's newer than this one. */
export function newerRelease<Release extends EnabledTheme>(
	{ themeId, version }: EnabledTheme,
	releases: readonly Release[],
): Release | undefined {
	const [newest] = newestFirst(themeId, releases)
	return newest && semver.gt(newest.version, version) ? newest : undefined
}

const parentOf = (themeId: string, releases: readonly ListedRelease[]) =>
	releases.find((release) => release.themeId === themeId)?.parentThemeId

/** The list with a theme turned on, last, at its newest release that works with its parent's. */
export function turnedOn(
	list: EnabledList,
	themeId: string,
	releases: readonly ListedRelease[],
): EnabledList {
	const newest = newestThatWorks(themeId, list, releases)
	return newest ? [...list, { themeId, version: newest.version }] : list
}

/** The list with a theme turned off, and the themes built on it with it. */
export const turnedOff = (
	list: EnabledList,
	themeId: string,
	releases: readonly ListedRelease[],
): EnabledList =>
	list.filter(
		(enabled) => enabled.themeId !== themeId && parentOf(enabled.themeId, releases) !== themeId,
	)

/** The list with a theme that's on at another of its releases. The themes built on it go with it: to a
 * newer one, each at its newest release that works with that; to an older one, each stays as it is
 * unless it doesn't work with that, so going back moves no theme that needn't move. One with none that
 * works goes off. */
export function switchedTo(
	list: EnabledList,
	{ themeId, version }: EnabledTheme,
	releases: readonly ListedRelease[],
): EnabledList {
	const goesBack = list.some(
		(enabled) => enabled.themeId === themeId && isOlderVersion(version, enabled.version),
	)
	const switched = list.map((enabled) =>
		enabled.themeId === themeId ? { themeId, version } : enabled,
	)
	return switched.flatMap((enabled) => {
		if (parentOf(enabled.themeId, releases) !== themeId) return [enabled]
		const release = releaseOf(enabled, releases)
		if (goesBack && release && worksWith(release, version)) return [enabled]
		const newest = newestThatWorks(enabled.themeId, switched, releases)
		return newest?.works ? [{ themeId: enabled.themeId, version: newest.version }] : []
	})
}

/** The list with a theme one place earlier or later; as it is, at the list's end. */
export function moved(list: EnabledList, themeId: string, by: -1 | 1): EnabledList {
	const from = list.findIndex((enabled) => enabled.themeId === themeId)
	const theme = list[from]
	const neighbour = list[from + by]
	if (!theme || !neighbour) return list
	return list.map((enabled) =>
		enabled === theme ? neighbour : enabled === neighbour ? theme : enabled,
	)
}

/** The list with a theme first, as the main theme, turned on if it was off. */
export function madeMain(
	list: EnabledList,
	themeId: string,
	releases: readonly ListedRelease[],
): EnabledList {
	const on = list.some((enabled) => enabled.themeId === themeId)
		? list
		: turnedOn(list, themeId, releases)
	return on.toSorted((a, b) => Number(b.themeId === themeId) - Number(a.themeId === themeId))
}

/** What changing one site's themes to another's does, each in words for an admin: "Dark off". */
export function themeChanges(
	from: ThemeChoices,
	to: ThemeChoices,
	releases: readonly ListedRelease[],
): string[] {
	const changes = listChanges(from.list, to.list, releases)
	const { light, dark } = to.modes
	const lightId = light ?? to.list[0]?.themeId
	if (light !== from.modes.light && lightId !== undefined)
		changes.push(`${nameOf(lightId, releases)} the light theme`)
	if (dark !== from.modes.dark)
		changes.push(
			dark === undefined ? 'no dark theme' : `${nameOf(dark, releases)} the dark theme`,
		)
	return changes
}

function listChanges(
	from: EnabledList,
	to: EnabledList,
	releases: readonly ListedRelease[],
): string[] {
	const inList = (list: EnabledList, themeId: string) =>
		list.find((theme) => theme.themeId === themeId)
	const switches = to.flatMap(({ themeId, version }) => {
		const name = nameOf(themeId, releases)
		const before = inList(from, themeId)
		if (!before) return [`${name} on`]
		if (before.version === version) return []
		return isOlderVersion(version, before.version)
			? [`${name} back to ${version}`]
			: [`${name} updated to ${version}`]
	})
	const off = from.filter(({ themeId }) => !inList(to, themeId))
	return [
		...switches,
		...off.map(({ themeId }) => `${nameOf(themeId, releases)} off`),
		...orderChange(from, to, releases),
	]
}

// The main theme's change says the order's too, as it's the first.
function orderChange(
	from: EnabledList,
	to: EnabledList,
	releases: readonly ListedRelease[],
): string[] {
	const [main] = to
	if (main && main.themeId !== from[0]?.themeId)
		return [`${nameOf(main.themeId, releases)} the main theme`]
	// The themes on both before and after, in the first list's order.
	const inBoth = (list: EnabledList, other: EnabledList) =>
		list
			.map(({ themeId }) => themeId)
			.filter((id) => other.some(({ themeId }) => themeId === id))
			.join()
	return inBoth(from, to) === inBoth(to, from) ? [] : ['a new order']
}
