import { memoryDatabase } from '@sitefreq/api/d1Memory'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { TEST_THEME_CLASS, TEST_THEME_RULES, TEST_THEME_TOKENS } from './testTheme'

// Builds, once per run, the test site the checks open, so a server left running serves the code as
// it is now; and the stylesheet the checks use: the seed plus the test theme, in a throwaway
// database in memory, through the real generator, with the design it's built from. The checks
// then depend on the code (api/src, read as it is now), not on whether a database is seeded or
// edited.

const clientDir = dirname(dirname(fileURLToPath(import.meta.url)))
const apiDir = join(dirname(clientDir), 'api')
const outDir = join(clientDir, 'node_modules/.tmp/e2e')

export default async function globalSetup(): Promise<void> {
	execFileSync('pnpm', ['--filter', 'test-site', 'build'], { stdio: 'ignore' })

	// Vite reads the api's TypeScript (with its .js import paths) as the preview does.
	const vite = await createServer({
		root: apiDir,
		configFile: false,
		logLevel: 'warn',
		appType: 'custom',
		server: { middlewareMode: true, hmr: false, ws: false },
		optimizeDeps: { noDiscovery: true, include: [] },
	})
	try {
		const load = (file: string) => vite.ssrLoadModule(`/@fs${join(apiDir, file)}`)
		const { installCallsOf, seed } = await load('src/domain/seed.ts')
		const { installOurTheme } = await load('src/domain/platformInstall.ts')
		const { readDesignForRebuild, readSiteDesign } = await load('src/domain/siteDesign.ts')
		const { buildStylesheet } = await load('src/domain/stylesheetBuilder.ts')
		const { listEnabledThemes, setEnabledThemes } = await load('src/domain/themes.ts')
		const { PLATFORM_MODES } = await load('src/domain/platformReleases.ts')
		const { LAST_CHANGE_FOR_THEMES } = await load('src/version.ts')

		const db = await memoryDatabase()
		await seed(db)

		const enabled: {
			releaseId: string
			themeId: string
			version: string
			activationClass: string | null
		}[] = await listEnabledThemes(db)
		const root = enabled.find(({ activationClass }) => activationClass === 'theme-root')
		if (!root) throw new Error('The seed enables no root theme')
		const release: string = await installOurTheme(
			{
				engines: { sitefreq: `>=${LAST_CHANGE_FOR_THEMES}` },
				colorScheme: 'light',
				id: crypto.randomUUID(),
				name: 'Test',
				class: TEST_THEME_CLASS,
				version: '1.0.0',
				parent: { id: root.themeId, versions: `^${root.version}` },
				tokens: TEST_THEME_TOKENS,
				rules: TEST_THEME_RULES,
			},
			installCallsOf(db),
		)
		// Last, after the seed's.
		await setEnabledThemes(db, {
			releaseIds: [...enabled.map((t) => t.releaseId), release],
			modes: PLATFORM_MODES,
		})

		mkdirSync(outDir, { recursive: true })
		const stylesheet = join(outDir, 'sf-system.css')
		const built = buildStylesheet(await readSiteDesign(db))
		// The checks' themes build cleanly, as the seed's must.
		if (built.warnings.list.length > 0)
			throw new Error(
				`The checks' themes don't build cleanly: ${JSON.stringify(built.warnings)}`,
			)
		writeFileSync(stylesheet, built.css)
		// The token list and what it says about themes, stored with it, and the same design as the
		// server sends an admin's page to rebuild them from.
		const tokens = join(outDir, 'enabled-tokens.json')
		writeFileSync(tokens, JSON.stringify(built.enabledTokens))
		const themes = join(outDir, 'published-themes.json')
		writeFileSync(themes, JSON.stringify(built.publishedThemes))
		const design = join(outDir, 'design.json')
		writeFileSync(design, JSON.stringify(await readDesignForRebuild(db, 'none')))
		// Workers start after this and inherit the environment.
		process.env['SF_TEST_STYLESHEET'] = stylesheet
		process.env['SF_TEST_ENABLED_TOKENS'] = tokens
		process.env['SF_TEST_PUBLISHED_THEMES'] = themes
		process.env['SF_TEST_DESIGN'] = design
	} finally {
		await vite.close()
	}
}
