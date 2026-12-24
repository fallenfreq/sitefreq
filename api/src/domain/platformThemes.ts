// The platform's own themes, Root and Dark, by their files' names in api/themes/, a parent before
// its child: what the seed loads, and what the release record versions with the platform (T-224).
import darkFile from '../../themes/dark.json' with { type: 'json' }
import rootFile from '../../themes/root.json' with { type: 'json' }
import { type ThemeFile, themeFile } from './themeFile.js'

const FILES = { 'root.json': rootFile, 'dark.json': darkFile }

export const platformThemeFiles = (): { name: string; file: ThemeFile }[] =>
	Object.entries(FILES).map(([name, json]) => ({ name, file: themeFile.parse(json) }))
