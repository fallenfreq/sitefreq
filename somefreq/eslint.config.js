import sitefreq from '@sitefreq/eslint-config'
import { defineConfig } from 'eslint/config'
import globals from 'globals'

export default defineConfig([
	...sitefreq,
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], languageOptions: { globals: globals.browser } },
	{
		// The map demo's code doesn't hold to the strict type rules: these are the ones it breaks.
		files: ['src/components/map/**', 'src/views/demo/GoogleMap.vue'],
		rules: {
			'@typescript-eslint/consistent-type-assertions': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
		},
	},
	// The map's page reads Google Maps' script, which it loads itself.
	{ files: ['src/**/*.vue'], languageOptions: { globals: { google: 'readonly' } } },
])
