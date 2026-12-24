import type { Db } from '../db.js'
import { enabledThemes, themes } from '../schemas/theme.js'
import { COLLAPSE_THRESHOLDS } from './collapseThresholdDefaults.js'
import { setCollapseThreshold } from './collapseThresholds.js'
import { platformThemeFiles } from './platformThemes.js'
import { checkThemeInstall } from './themeInstall.js'
import { readThemeRows } from './themeRead.js'
import { setEnabledThemes } from './themes.js'
import { readInstallState, storeThemeRelease } from './themeStore.js'

// The design the platform starts with: the platform's themes, Root and Dark, from their files. Each
// theme's id and version are its file's, so the seed is the same everywhere but for its releases'
// ids, chosen as each is loaded. The names a theme's
// rows point at are the migrations' (T-206), which the seed leaves alone: a theme made on an older
// release may name one this release no longer has.

async function wipeThemes(db: Db): Promise<void> {
	// The enabled list first: it keeps a release that's on from being deleted.
	await db.delete(enabledThemes)
	// Themes cascade to their releases, and releases to their rows.
	await db.delete(themes)
}

/** Installs a theme file of ours as an admin's page does, with every check, but from no tab, and
 * returns its release's id. A refusal or a warning is a fault in the file. */
export async function installThemeFile(db: Db, file: unknown): Promise<string> {
	const check = await checkThemeInstall(file, {
		installState: (themeId) => readInstallState(db, themeId),
		releaseRows: (releaseIds) => readThemeRows(db, releaseIds),
	})
	if (check.state === 'alreadyInstalled') throw new Error(check.message)
	const faults = check.state === 'refused' ? check.reasons : check.warnings
	if (check.state === 'refused' || faults.length > 0)
		throw new Error(
			`The theme file isn't clean:\n${faults.map(({ piece, cause }) => `${piece}: ${cause}`).join('\n')}`,
		)
	const { rows, madeFromVersion } = check
	await storeThemeRelease(db, { rows, madeFromVersion, savedFrom: null })
	const [release] = rows.releaseRows
	if (!release) throw new Error('A file makes one release')
	return release.id
}

export async function seed(db: Db): Promise<void> {
	await wipeThemes(db)

	// A parent before its child.
	const releaseIds: string[] = []
	for (const { file } of platformThemeFiles()) releaseIds.push(await installThemeFile(db, file))
	await setEnabledThemes(db, releaseIds)

	// System config, not theme data (collapseThresholdDefaults.ts): written over the ones it
	// names, never wiped, so a site's other thresholds survive a reseed.
	for (const t of COLLAPSE_THRESHOLDS) {
		await setCollapseThreshold(db, t.name, t.value)
	}
}
