import sitefreq from '@sitefreq/eslint-config'
import { defineConfig } from 'eslint/config'
import globals from 'globals'

export default defineConfig([
	...sitefreq,
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], languageOptions: { globals: globals.browser } },
	// The map's page reads Google Maps' script, which it loads itself.
	{ files: ['src/**/*.vue'], languageOptions: { globals: { google: 'readonly' } } },
])
