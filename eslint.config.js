import js from '@eslint/js'
import json from '@eslint/json'
import markdown from '@eslint/markdown'
import { isPublicDoc } from '@sitefreq/shared/docs'
import stylistic from '@stylistic/eslint-plugin'
import { createNodeResolver, importX } from 'eslint-plugin-import-x'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import tseslint from 'typescript-eslint'
import glossaryLinks from './lint/glossaryLinks.mjs'
import { pages } from './test/themeDocs.mjs'

// The docs whose glossary words are linked (docs/README.md, "The glossary"): every page the site
// shows to everyone, from its front matter, and the editor's. The maintainers' other pages join
// as the clear-words pass reaches them.
const GLOSSARY_LINKED = [
	...pages(import.meta.dirname).filter((path) =>
		isPublicDoc(readFileSync(join(import.meta.dirname, path), 'utf8')),
	),
	'docs/editor.md',
]

// No casts, `any` or `!`, so the types hold everywhere in the files given them. A rule's `check` is
// written as a function, not a method, as TypeScript lets a method narrow what it's given.
export const strictTypes = {
	'@typescript-eslint/no-explicit-any': 'error',
	'@typescript-eslint/no-non-null-assertion': 'error',
	'@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
	'@typescript-eslint/method-signature-style': ['error', 'property'],
}

export default defineConfig([
	globalIgnores(
		[
			'**/dist',
			'**/node_modules',
			'**/_demos',
			'./api/{client_dist,functions}',
			'**/.wrangler',
			'**/components.d.ts',
			// Generated locally, ignored by git: Playwright's output and the built component preview.
			'**/test-results',
			'**/playwright-report',
			'**/preview/out',
		],
		'Global Ignores',
	),
	{
		files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
		plugins: { js },
		extends: ['js/recommended'],
		languageOptions: { globals: globals.node },
	},
	tseslint.configs.strict,
	tseslint.configs.stylistic,
	{
		files: ['**/*.json'],
		ignores: ['tsconfig.*json'],
		plugins: { json },
		language: 'json/json',
		extends: ['json/recommended'],
	},
	{
		files: ['**/*.jsonc', '**/tsconfig.*json', '.vscode/settings.json'],
		plugins: { json },
		language: 'json/jsonc',
		extends: ['json/recommended'],
	},
	{
		files: ['**/*.md'],
		plugins: { markdown },
		// The docs use GitHub's markdown (task lists, tables); the design system's pages start with
		// front matter (docs/README.md, "The design system's docs").
		language: 'markdown/gfm',
		languageOptions: { frontmatter: 'yaml' },
		extends: ['markdown/recommended'],
	},
	...(GLOSSARY_LINKED.length
		? [
				{
					files: GLOSSARY_LINKED,
					plugins: { docs: { rules: { 'glossary-links': glossaryLinks } } },
					rules: { 'docs/glossary-links': 'error' },
				},
			]
		: []),
	{
		files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'],
		plugins: {
			'@stylistic': stylistic,
		},
		languageOptions: { parser: tseslint.parser, sourceType: 'module', globals: globals.node },
		rules: {
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
			'@typescript-eslint/no-dynamic-delete': 'off',
			'no-unused-vars': 'off',
			'@typescript-eslint/no-unused-vars': [
				'error',
				{
					args: 'all',
					argsIgnorePattern: '^_',
					caughtErrors: 'all',
					caughtErrorsIgnorePattern: '^_',
					destructuredArrayIgnorePattern: '^_',
					varsIgnorePattern: '^_',
					ignoreRestSiblings: true,
				},
			],
		},
	},
	{ files: ['shared/**/*.ts', 'design-system/**/*.{ts,mjs}'], rules: strictTypes },
	{
		// Each package uses another only through its exports, and only one it lists in its own
		// package.json, so the design system stays one package nothing reaches into: it will one day
		// be its own repo (design-system/README.md).
		files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'],
		plugins: { 'import-x': importX },
		settings: {
			'import-x/resolver-next': [
				createNodeResolver({ extensions: ['.ts', '.mts', '.js', '.mjs', '.vue', '.json'] }),
			],
		},
		rules: {
			'import-x/no-relative-packages': 'error',
			'import-x/no-extraneous-dependencies': 'error',
		},
	},
	// A package's lint settings build on the repo's own settings and tools: settings, not code
	// anything ships.
	{
		files: ['**/eslint.config.js'],
		rules: {
			'import-x/no-relative-packages': 'off',
			'import-x/no-extraneous-dependencies': 'off',
		},
	},
])
