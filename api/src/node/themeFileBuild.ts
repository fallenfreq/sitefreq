// The stylesheet the platform's seed and a site's own theme files make, built in memory as the
// layout checks build theirs (client/e2e/globalSetup.ts): for a site's check that its themes install
// and build cleanly.
import { installOurTheme } from '../domain/platformInstall.js'
import { PLATFORM_MODES } from '../domain/platformReleases.js'
import { installCallsOf, seed } from '../domain/seed.js'
import { readSiteDesign } from '../domain/siteDesign.js'
import { buildStylesheet, type BuiltStylesheet } from '../domain/stylesheetBuilder.js'
import { listEnabledThemes, setEnabledThemes } from '../domain/themes.js'
import { memoryDatabase } from './d1Memory.js'

/**
 * Builds the seed's themes and these theme files (as their JSON holds them), enabled after the
 * seed's in the order given. Returns what the build gives: the CSS, the token list and its
 * warnings. A file an install would refuse, or warn about, throws.
 */
export async function buildSeedWith(files: unknown[]): Promise<BuiltStylesheet> {
	const db = await memoryDatabase()
	await seed(db)
	const enabled = await listEnabledThemes(db)
	const releaseIds = enabled.map(({ releaseId }) => releaseId)
	for (const file of files) releaseIds.push(await installOurTheme(file, installCallsOf(db)))
	await setEnabledThemes(db, { releaseIds, modes: PLATFORM_MODES })
	return buildStylesheet(await readSiteDesign(db))
}
