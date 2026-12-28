import sitefreq from '@sitefreq/eslint-config'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'

export default defineConfig([
	...sitefreq,
	// The dev environment's build (wrangler.toml's [env.dev]), as the shared settings skip dist/.
	globalIgnores(['dist-dev'], "The dev environment's build"),
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], languageOptions: { globals: globals.browser } },
])
