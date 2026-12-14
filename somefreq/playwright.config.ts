import { defineConfig } from '@playwright/test'

// Somefreq's own checks in a real browser (e2e/), run with `pnpm test:ui`: what Somefreq adds to
// the platform (its menu, brand, keys and addresses). The platform's own are the client's,
// against the test site. They use the installed Chrome and the dev server on 8788, starting it if
// it isn't running.
export default defineConfig({
	testDir: './e2e',
	fullyParallel: true,
	reporter: 'list',
	use: { baseURL: 'http://localhost:8788', channel: 'chrome' },
	webServer: {
		command: 'pnpm dev',
		cwd: '..',
		url: 'http://localhost:8788',
		reuseExistingServer: true,
		timeout: 180_000,
	},
})
