// What this Sitefreq brings: Root's and Dark's releases, as the list's rules read them, so the themes
// page can offer one that isn't installed yet (T-232). Straight from their files, unchecked, in a file
// of its own: the page lists them without loading the install.
import darkFile from '../../themes/dark.json' with { type: 'json' }
import rootFile from '../../themes/root.json' with { type: 'json' }
import {
	type EnabledTheme,
	type ListedRelease,
	type ModeThemes,
	isSameRelease,
} from './enabledList.js'

/** The releases this Sitefreq brings, a parent before its child. */
export const platformReleases: readonly (ListedRelease & { author: string | null })[] = [
	{
		themeId: rootFile.id,
		version: rootFile.version,
		name: rootFile.name,
		author: rootFile.author,
		activationClass: rootFile.class,
		parentThemeId: null,
		parentVersions: null,
	},
	{
		themeId: darkFile.id,
		version: darkFile.version,
		name: darkFile.name,
		author: darkFile.author,
		activationClass: darkFile.class,
		parentThemeId: darkFile.parent.id,
		parentVersions: darkFile.parent.versions,
	},
]

/** The light and the dark theme a new site starts with: Root, its main theme, and Dark. */
export const PLATFORM_MODES: ModeThemes = { dark: darkFile.id }

/** Whether this Sitefreq brings this release, so it's always there to turn on. */
export const isPlatformRelease = (theme: EnabledTheme): boolean =>
	platformReleases.some((release) => isSameRelease(release, theme))

/** Whether a theme is one Sitefreq brings, at any of its releases. */
export const isPlatformTheme = (themeId: string): boolean =>
	platformReleases.some((release) => release.themeId === themeId)
