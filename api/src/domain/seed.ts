import type { Db } from '../db.js'
import { enabledThemes, modeThemes, themes } from '../schemas/theme.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { setCollapseThreshold } from './collapseThresholds.js'
import { type InstallCalls, installPlatformThemes } from './platformInstall.js'
import { PLATFORM_MODES } from './platformReleases.js'
import { readThemeRows } from './themeRead.js'
import { setEnabledThemes } from './themes.js'
import { readInstallState, storeThemeRelease } from './themeStore.js'

// The design the platform starts with: the platform's themes, Root and Dark, from their files. Each
// theme's id and version are its file's, so the seed is the same everywhere but for its releases'
// ids, chosen as each is loaded. The names a theme's
// rows point at are the migrations' (T-206), which the seed leaves alone: a theme made on an older
// release may name one this release no longer has.

async function wipeThemes(db: Db): Promise<void> {
	// The enabled list first, after what points at it: it keeps a release that's on from being deleted.
	await db.delete(modeThemes)
	await db.delete(enabledThemes)
	// Themes cascade to their releases, and releases to their rows.
	await db.delete(themes)
}

/** An install's calls, straight to a database: from no tab. */
export const installCallsOf = (db: Db): InstallCalls => ({
	installState: (themeId) => readInstallState(db, themeId),
	releaseRows: (releaseIds) => readThemeRows(db, releaseIds),
	storeRelease: ({ rows, madeFromVersion }) =>
		storeThemeRelease(db, { rows, madeFromVersion, savedFrom: null }),
})

export async function seed(db: Db): Promise<void> {
	await wipeThemes(db)

	const releaseIds = await installPlatformThemes(installCallsOf(db))
	await setEnabledThemes(db, { releaseIds, modes: PLATFORM_MODES })

	// System config, not theme data (collapseThresholdDefaults.ts): written over the ones it
	// names, never wiped, so a site's other thresholds survive a reseed.
	for (const t of COLLAPSE_THRESHOLDS) {
		await setCollapseThreshold(db, t.name, t.value)
	}
}
