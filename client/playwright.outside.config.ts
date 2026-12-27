import { defineConfig } from '@playwright/test'

// The outside-site check's browser check (CONTRIBUTING.md, "The outside-site check"): test-site's
// copy outside the repo, installed from the packed archives, started by its own `start`. Chrome
// and the root theme only, and none of playwright.config.ts's setup, which builds from the repo's
// source.
const site = process.env['SITEFREQ_OUTSIDE_SITE']
if (!site) throw new Error('SITEFREQ_OUTSIDE_SITE names the copy (scripts/outside-site.mjs)')

export default defineConfig({
	testDir: './e2e',
	testMatch: 'outside.spec.ts',
	reporter: 'list',
	use: { baseURL: 'http://localhost:8789', channel: 'chrome' },
	webServer: {
		command: 'pnpm start',
		cwd: site,
		url: 'http://localhost:8789',
		// A server already there is the repo's test-site, not the copy.
		reuseExistingServer: false,
		timeout: 180_000,
	},
})
