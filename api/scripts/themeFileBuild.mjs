// The stylesheet the platform's seed and a site's own theme files make, built in memory as the
// layout checks build theirs (client/e2e/globalSetup.ts): for a site's check that its themes build
// cleanly, and to try a theme before a site can install it (T-180). Reads dist/, which the API's
// build and `pnpm dev` keep current.
import { memoryDatabase } from './d1Memory.mjs'

/**
 * Builds the seed's themes and these theme files (as their JSON holds them), enabled after the
 * seed's in the order given. Returns what the build gives: the CSS, the token list and its
 * warnings. A file its schema refuses throws.
 */
export async function buildSeedWith(files) {
	const [
		{ seed },
		{ readSiteDesign },
		{ buildStylesheet },
		{ listEnabledThemes, setEnabledThemes },
		{ themeFile },
		{ loadThemeFile },
	] = await Promise.all([
		import('../dist/domain/seed.js'),
		import('../dist/domain/siteDesign.js'),
		import('../dist/domain/stylesheetBuilder.js'),
		import('../dist/domain/themes.js'),
		import('../dist/domain/themeFile.js'),
		import('../dist/domain/themeLoad.js'),
	])
	const db = await memoryDatabase()
	await seed(db)
	const enabled = await listEnabledThemes(db)
	const themes = files.map((file) => themeFile.parse(file))
	for (const theme of themes) await loadThemeFile(db, theme)
	await setEnabledThemes(db, [...enabled.map(({ id }) => id), ...themes.map(({ id }) => id)])
	return buildStylesheet(await readSiteDesign(db))
}
