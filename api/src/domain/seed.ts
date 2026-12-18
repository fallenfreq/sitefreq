import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import darkFile from '../../themes/dark.json' with { type: 'json' }
import rootFile from '../../themes/root.json' with { type: 'json' }
import type { Db } from '../db.js'
import { classVocabulary, enabledThemes, themes } from '../schemas/theme.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { setCollapseThreshold } from './collapseThresholds.js'
import { seedDesignLists, wipeDesignLists } from './designLists.js'
import { themeFile } from './themeFile.js'
import { loadThemeFile } from './themeLoad.js'
import { setEnabledThemes } from './themes.js'
import { addVocabularyEntry } from './vocabulary.js'

// The design the platform starts with: the class vocabulary, the lists a theme's rows name, and
// the platform's themes, Root and Dark, from their files. Each theme's id and version are its
// file's, so the seed is the same everywhere.

async function wipeDesignSystem(db: Db): Promise<void> {
	// The enabled list first: it keeps an enabled theme from being deleted.
	await db.delete(enabledThemes)
	// Themes cascade to their rows (parts, theme_rules, theme_settings and what hangs off them).
	await db.delete(themes)
	// The lists the themes' rows named, and the vocabulary, now nothing points at them.
	await wipeDesignLists(db)
	await db.delete(classVocabulary)
}

export async function seed(db: Db): Promise<void> {
	await wipeDesignSystem(db)

	// The lists first: a theme's rows point at them.
	for (const v of VOCABULARY) {
		await addVocabularyEntry(db, v)
	}
	await seedDesignLists(db)

	// A parent before its child.
	const files = [rootFile, darkFile].map((file) => themeFile.parse(file))
	for (const file of files) await loadThemeFile(db, file)
	await setEnabledThemes(
		db,
		files.map(({ id }) => id),
	)

	// System config, not theme data (collapseThresholdDefaults.ts): written over the ones it
	// names, never wiped, so a site's other thresholds survive a reseed.
	for (const t of COLLAPSE_THRESHOLDS) {
		await setCollapseThreshold(db, t.name, t.value)
	}
}
