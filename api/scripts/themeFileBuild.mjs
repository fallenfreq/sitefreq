// The stylesheet the platform's seed and a site's own theme files make, built in memory as the
// layout checks build theirs (client/e2e/globalSetup.ts): for a site's check that its themes install
// and build cleanly. Reads dist/, which the API's build and `pnpm dev` keep current.
import { memoryDatabase } from './d1Memory.mjs'

/**
 * Builds the seed's themes and these theme files (as their JSON holds them), enabled after the
 * seed's in the order given. Returns what the build gives: the CSS, the token list and its
 * warnings. A file an install would refuse, or warn about, throws.
 */
export async function buildSeedWith(files) {
	const [
		{ installCallsOf, seed },
		{ installOurTheme },
		{ readSiteDesign },
		{ buildStylesheet },
		{ listEnabledThemes, setEnabledThemes },
		{ PLATFORM_MODES },
	] = await Promise.all([
		import('../dist/domain/seed.js'),
		import('../dist/domain/platformInstall.js'),
		import('../dist/domain/siteDesign.js'),
		import('../dist/domain/stylesheetBuilder.js'),
		import('../dist/domain/themes.js'),
		import('../dist/domain/platformReleases.js'),
	])
	const db = await memoryDatabase()
	await seed(db)
	const enabled = await listEnabledThemes(db)
	const releaseIds = enabled.map(({ releaseId }) => releaseId)
	for (const file of files) releaseIds.push(await installOurTheme(file, installCallsOf(db)))
	await setEnabledThemes(db, { releaseIds, modes: PLATFORM_MODES })
	return buildStylesheet(await readSiteDesign(db))
}
