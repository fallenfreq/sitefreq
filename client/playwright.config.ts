import { defineConfig } from '@playwright/test'
import type { ThemeOption } from './e2e/fixtures'
import { TEST_THEME_CLASS } from './e2e/testTheme'

// Layout checks in a real browser (client/e2e), run with `pnpm test:ui`. They use the installed
// Chrome and Playwright's WebKit (Safari's engine), and the test site's server on 8789 (test-site/,
// a site with a database of its own, never deployed), starting it if it isn't running. Each run
// builds the test site first and its stylesheet from the seed in memory (e2e/globalSetup.ts). In each browser, every check runs under the root theme and
// again under a deliberately different test theme; the demo page's, the theme comparison and the
// root theme's own looks (root-theme/) once.
const themes = [
	{ name: 'root theme', use: {} },
	{
		name: 'test theme',
		use: { themeClass: TEST_THEME_CLASS },
		// The demo page is checked as it looks; the theme check compares the two itself; root-theme/
		// checks how the root theme looks, which another theme may choose differently; a page drawn
		// ahead of time is drawn, and served, the same under any theme.
		testIgnore: [
			'demo.spec.ts',
			'theme.spec.ts',
			'root-theme/**',
			'drawing.spec.ts',
			'serving.spec.ts',
		],
	},
]

export default defineConfig<ThemeOption>({
	testDir: './e2e',
	snapshotPathTemplate: '{testDir}/__snapshots__/{testFileName}/{arg}{ext}',
	globalSetup: './e2e/globalSetup.ts',
	fullyParallel: true,
	workers: 4,
	reporter: 'list',
	// GitHub's machines take several times as long as a maintainer's. A check that fails there is tried
	// once more, and listed as flaky if it then passes: one to look into (T-274).
	...(process.env['CI'] && { timeout: 90_000, expect: { timeout: 20_000 }, retries: 1 }),
	use: {
		baseURL: 'http://localhost:8789',
		viewport: { width: 1440, height: 900 },
	},
	projects: [
		...themes.map((theme) => ({
			...theme,
			name: `Chrome, ${theme.name}`,
			use: {
				...theme.use,
				channel: 'chrome',
				// On Linux, Chrome gives letters coloured edges, which a check that reads a capture's
				// colours takes for colours of the page's.
				launchOptions: { args: ['--disable-lcd-text'] },
			},
		})),
		...themes.map((theme) => ({
			...theme,
			name: `WebKit, ${theme.name}`,
			use: { ...theme.use, browserName: 'webkit' as const },
			// WebKit draws text and form controls a little differently: its own accepted demo page.
			snapshotPathTemplate: '{testDir}/__snapshots__/{testFileName}/webkit/{arg}{ext}',
		})),
	],
	webServer: {
		// The site's commands run the api's built code, as an installed one does: it's built first.
		command: 'pnpm --filter @sitefreq/api compile && pnpm --filter test-site start',
		cwd: '..',
		url: 'http://localhost:8789',
		reuseExistingServer: true,
		timeout: 180_000,
	},
})
