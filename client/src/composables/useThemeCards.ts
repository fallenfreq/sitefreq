import type { useThemeDraft } from '#/composables/useThemeDraft'
import type { KnownRelease } from '#/services/knownReleases'
import { buildWarningMessage } from '@sitefreq/api/buildWarningMessage'
import type { Severity } from '@sitefreq/api/buildWarnings'
import {
	deleteRefusal,
	isOlderVersion,
	isSameList,
	isSameRelease,
	listRefusal,
	madeMain,
	modesThatHold,
	moved,
	newerRelease,
	newestFirst,
	switchedTo,
	themeChanges,
	turnedOff,
	turnedOn,
	type EnabledList,
	type EnabledTheme,
} from '@sitefreq/api/enabledList'
import { isPlatformRelease } from '@sitefreq/api/platformReleases'
import { computed } from 'vue'

/** What going to another version of a theme that's on would do. */
interface VersionChange {
	version: string
	/** What else would change with it, in words: "Dark updated to 1.0.1", "Dark off". */
	withIt: string[]
	/** Why it can't be done now; none when it can. */
	refusal: string | undefined
}

/** A newer version of a theme that's on. */
export interface ThemeUpdate extends VersionChange {
	/** The theme it's built on, when that one's own update brings it. */
	comesWith: string | undefined
}

/** One of a theme's versions, as its card lists them. */
export interface ShownVersion {
	version: string
	/** What there is to say of it: that visitors have it, or why it can't be used or deleted. */
	about: string | undefined
	/** Going to it from the version that's on, where that's offered here. */
	change: (VersionChange & { isOlder: boolean }) | undefined
	/** Its release, to delete; none when it can't be. */
	deletableId: string | undefined
}

/** A theme as the page shows it, with the admin's unpublished changes. */
export interface ShownTheme {
	/** The release that's on, or the one that would go on. */
	release: KnownRelease
	isOn: boolean
	isMain: boolean
	/** Picked as the site's light theme, over the main one. */
	isLight: boolean
	/** Picked as the site's dark theme. */
	isDark: boolean
	/** Why it can't be turned on, or off; none when it can. */
	switchRefusal: string | undefined
	canMoveUp: boolean
	canMoveDown: boolean
	canBeMain: boolean
	update: ThemeUpdate | undefined
	/** What the build visitors have found broken in this release, while it's the one they have, each
	 * as an admin reads it. A release not published yet hasn't been asked. */
	errors: string[]
	/** What that build found only untidy, the same way. */
	warnings: string[]
	/** Newest first; none where there's only the one, with nothing to do or say. */
	versions: ShownVersion[]
}

/** Each theme with what can be done with it, and the edits. What can be done is what the server would
 * take (enabledList.ts). */
export function useThemeCards({
	siteThemes,
	published,
	wanted,
	releases,
	change,
}: ReturnType<typeof useThemeDraft>) {
	const publishedList = computed(() => published.value.list)
	const wantedList = computed(() => wanted.value.list)
	const refusalOf = (list: EnabledList) => listRefusal(list, releases.value)
	const isOffered = (list: EnabledList) =>
		!isSameList(list, wantedList.value) && refusalOf(list) === undefined
	const switched = (themeId: string) =>
		wantedList.value.some((theme) => theme.themeId === themeId)
			? turnedOff(wantedList.value, themeId, releases.value)
			: turnedOn(wantedList.value, themeId, releases.value)

	const goingTo = (theme: EnabledTheme): VersionChange => {
		const list = switchedTo(wantedList.value, theme, releases.value)
		// Its own change comes before those built on it, as it does in the list.
		const { modes } = wanted.value
		const to = { list, modes: modesThatHold({ list, modes }, releases.value) }
		const [, ...withIt] = themeChanges(wanted.value, to, releases.value)
		return { version: theme.version, withIt, refusal: refusalOf(list) }
	}
	const updateOf = (release: KnownRelease): ThemeUpdate | undefined => {
		const newer = newerRelease(release, releases.value)
		return newer && { ...goingTo(newer), comesWith: parentBringing(newer) }
	}
	// The name of the parent whose update would turn this release on.
	const parentBringing = (release: KnownRelease): string | undefined => {
		const parentOn = wantedList.value.find(({ themeId }) => themeId === release.parentThemeId)
		const newer = parentOn && newerRelease(parentOn, releases.value)
		if (!newer) return undefined
		const updated = switchedTo(wantedList.value, newer, releases.value)
		return refusalOf(updated) === undefined
			&& updated.some((theme) => isSameRelease(theme, release))
			? newer.name
			: undefined
	}

	// `on`: the version that's on, if the theme is.
	const versionsOf = (themeId: string, on: string | undefined): ShownVersion[] => {
		const all = newestFirst(themeId, releases.value)
		const versions = all.map((release, index): ShownVersion => {
			const { id, version } = release
			// The newest has the update's button.
			const going =
				on !== undefined && on !== version && index > 0 ? goingTo(release) : undefined
			const keepReason = keepReasonOf(release)
			return {
				version,
				about: isPublished(release)
					? 'Visitors have this one'
					: on === version
						? 'Not published yet'
						: (going?.refusal ?? keepReason),
				change:
					on !== undefined && going && going.refusal === undefined
						? { ...going, isOlder: isOlderVersion(version, on) }
						: undefined,
				deletableId: isOwn(release) && keepReason === undefined ? id : undefined,
			}
		})
		const hasMore = all.length > 1 || (on === undefined && all.some(isOwn))
		return hasMore ? versions : []
	}
	// Whether it's the site's to delete: what Sitefreq brings is always there, so nothing would go.
	const isOwn = (release: KnownRelease) => release.id !== undefined && !isPlatformRelease(release)
	// Why one of the site's own can't be deleted, by what's published or by the changes.
	const keepReasonOf = (release: KnownRelease) =>
		isOwn(release)
			? [publishedList.value, wantedList.value]
					.map((list) => deleteRefusal(release, list, siteThemes.value?.releases ?? []))
					.find((why) => why !== undefined)
			: undefined

	const isPublished = (release: KnownRelease) =>
		publishedList.value.some((theme) => isSameRelease(theme, release))
	const foundIn = (release: KnownRelease, severity: Severity) =>
		isPublished(release)
			? (siteThemes.value?.warnings.list ?? [])
					.filter(
						(warning) =>
							warning.themeId === release.themeId && warning.severity === severity,
					)
					.map(buildWarningMessage)
			: []

	const shown = (theme: EnabledTheme, isOn: boolean): ShownTheme[] => {
		const { themeId, version } = theme
		const release = releases.value.find((other) => isSameRelease(other, theme))
		if (!release) return []
		return [
			{
				release,
				isOn,
				isMain: wantedList.value[0]?.themeId === themeId,
				isLight: wanted.value.modes.light === themeId,
				isDark: wanted.value.modes.dark === themeId,
				switchRefusal: refusalOf(switched(themeId)),
				canMoveUp: isOffered(moved(wantedList.value, themeId, -1)),
				canMoveDown: isOffered(moved(wantedList.value, themeId, 1)),
				canBeMain: isOffered(madeMain(wantedList.value, themeId, releases.value)),
				update: isOn ? updateOf(release) : undefined,
				errors: foundIn(release, 'error'),
				warnings: foundIn(release, 'warning'),
				versions: versionsOf(themeId, isOn ? version : undefined),
			},
		]
	}

	return {
		themesOn: computed(() => wantedList.value.flatMap((theme) => shown(theme, true))),
		themesOff: computed(() => {
			const off = new Set(releases.value.map(({ themeId }) => themeId))
			for (const { themeId } of wantedList.value) off.delete(themeId)
			// Each at the release that would go on, which is the last in the list with it on.
			return [...off].flatMap((themeId) =>
				turnedOn(wantedList.value, themeId, releases.value)
					.slice(-1)
					.flatMap((theme) => shown(theme, false)),
			)
		}),
		onSwitch: (themeId: string) => change(switched(themeId)),
		onMove: (themeId: string, by: -1 | 1) => change(moved(wantedList.value, themeId, by)),
		onUse: (theme: EnabledTheme) => change(switchedTo(wantedList.value, theme, releases.value)),
		onMakeMain: (themeId: string) =>
			change(madeMain(wantedList.value, themeId, releases.value)),
	}
}
