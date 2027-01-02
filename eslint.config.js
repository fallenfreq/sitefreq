import sitefreq from '@sitefreq/eslint-config'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'

export default defineConfig([
	...sitefreq,
	// A dev environment's build, for a site that keeps one apart (wrangler.toml's `[env.dev]`), as
	// the shared settings skip only dist/.
	globalIgnores(['dist-dev'], "The dev environment's build"),
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], languageOptions: { globals: globals.browser } },
])
