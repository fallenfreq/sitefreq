import { memoryDatabase } from '@sitefreq/api/d1Memory'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { TEST_THEME_CLASS, TEST_THEME_RULES, TEST_THEME_TOKENS } from './testTheme'

// Builds, once per run, the test site the checks open, so a server left running serves the code as
// it is now; and the stylesheet the checks use: the seed plus the test theme, in a throwaway
// database in memory, through the real generator. The checks then depend on the code (api/src,
// read as it is now), not on whether a database is seeded or edited.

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
		const { seed } = await load('src/domain/seed.ts')
		const { emitStylesheet } = await load('src/domain/generateCss.ts')
		const { listEnabledThemes, setEnabledThemes } = await load('src/domain/themes.ts')
		const { themeFile } = await load('src/domain/themeFile.ts')
		const { loadThemeFile } = await load('src/domain/themeLoad.ts')
		const { createClassRuleTrusted } = await load('src/domain/classRules.ts')

		const db = await memoryDatabase()
		await seed(db)

		const theme = themeFile.parse({
			format: 1,
			id: crypto.randomUUID(),
			name: 'Test',
			class: TEST_THEME_CLASS,
			version: '1.0.0',
			tokens: TEST_THEME_TOKENS,
		})
		await loadThemeFile(db, theme)
		for (const rule of TEST_THEME_RULES)
			await createClassRuleTrusted(db, {
				themeId: theme.id,
				...rule,
				classNames: [...rule.classNames],
			})
		// Last, after the seed's.
		const enabled: { id: string }[] = await listEnabledThemes(db)
		await setEnabledThemes(db, [...enabled.map((t) => t.id), theme.id])

		mkdirSync(outDir, { recursive: true })
		const stylesheet = join(outDir, 'sf-system.css')
		writeFileSync(stylesheet, await emitStylesheet(db))
		// Workers start after this and inherit the environment.
		process.env['SF_TEST_STYLESHEET'] = stylesheet
	} finally {
		await vite.close()
	}
}
