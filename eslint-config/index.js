// The lint settings for code built on the platform (README.md): the platform's packages and a
// site build on them, and add their own.
import js from '@eslint/js'
import json from '@eslint/json'
import markdown from '@eslint/markdown'
import stylistic from '@stylistic/eslint-plugin'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import { createNodeResolver, importX } from 'eslint-plugin-import-x'
import pluginVue from 'eslint-plugin-vue'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

// No casts, `any` or `!`, so the types hold everywhere. A rule's `check` is written as a function,
// not a method, as TypeScript lets a method narrow what it's given. On by default; code that
// can't hold to them yet turns off what it breaks, in its own settings.
export const strictTypes = {
	'@typescript-eslint/no-explicit-any': 'error',
	'@typescript-eslint/no-non-null-assertion': 'error',
	'@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
	'@typescript-eslint/method-signature-style': ['error', 'property'],
}

// For a package the platform publishes: a site installs only its dependencies and peers, so its
// shipped files import nothing else, types included; development dependencies serve only the
// files that aren't shipped. A `scripts/` folder counts as shipped: the api's commands live in
// one. A types-only package (`@types/semver`) passes when the package it describes is declared.
export const publishedDependencies = {
	'import-x/no-extraneous-dependencies': [
		'error',
		{
			devDependencies: ['**/test/**', '**/e2e/**', '**/preview/**', '**/*.config.*'],
			includeTypes: true,
		},
	],
}

export default defineConfig([
	globalIgnores(
		[
			'**/dist',
			'**/node_modules',
			'**/.wrangler',
			// Generated: Playwright's output.
			'**/test-results',
			'**/playwright-report',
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
		// GitHub's markdown (task lists, tables), and pages may start with front matter.
		language: 'markdown/gfm',
		languageOptions: { frontmatter: 'yaml' },
		extends: ['markdown/recommended'],
	},
	{
		files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'],
		plugins: {
			'@stylistic': stylistic,
		},
		languageOptions: { parser: tseslint.parser, sourceType: 'module', globals: globals.node },
		rules: {
			...strictTypes,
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
	{
		// A package uses another only through its exports, and only one it lists in its own
		// package.json.
		files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'],
		plugins: { 'import-x': importX },
		settings: {
			// TypeScript's resolver first, so a package that has only types (`hast`, from `@types/hast`)
			// is found, and checked, as TypeScript finds it. It reads the tsconfig.json of the folder
			// lint starts in, and the ones it references, so they must load.
			'import-x/resolver-next': [
				createTypeScriptImportResolver({ alwaysTryTypes: true }),
				createNodeResolver({ extensions: ['.ts', '.mts', '.js', '.mjs', '.vue', '.json'] }),
			],
		},
		rules: {
			'import-x/no-relative-packages': 'error',
			'import-x/no-extraneous-dependencies': 'error',
		},
	},
	// The script files' settings cover .vue too.
	{ files: ['**/*.vue'], plugins: { js }, extends: ['js/recommended'] },
	{
		// Vue's settings only for Vue files, as they conflict with the Markdown and JSON ones.
		files: ['**/*.vue'],
		extends: [pluginVue.configs['flat/recommended']],
		languageOptions: {
			parser: vueParser,
			parserOptions: {
				parser: tseslint.parser,
				ecmaVersion: 'latest',
				sourceType: 'module',
				extraFileExtensions: ['.vue'],
			},
		},
		rules: {
			// Prettier owns these (eslint-config-prettier's list of Vue rules it replaces).
			'vue/html-closing-bracket-newline': 'off',
			'vue/html-closing-bracket-spacing': 'off',
			'vue/html-end-tags': 'off',
			'vue/html-indent': 'off',
			'vue/html-quotes': 'off',
			'vue/max-attributes-per-line': 'off',
			'vue/multiline-html-element-content-newline': 'off',
			'vue/mustache-interpolation-spacing': 'off',
			'vue/no-multi-spaces': 'off',
			'vue/no-spaces-around-equal-signs-in-attribute': 'off',
			'vue/singleline-html-element-content-newline': 'off',
			// Prettier always writes void elements as <img />; the rule still self-closes empty
			// elements and components, which Prettier leaves as written.
			'vue/html-self-closing': ['error', { html: { void: 'any' } }],
			// An optional prop is left out rather than defaulted to undefined: with
			// exactOptionalPropertyTypes that stops undefined being passed by accident, and
			// left out and undefined can differ at runtime (a boolean prop left out is false).
			'vue/require-default-prop': 'off',
			// The base's no-unused-vars is replaced by Vue's, which reads the template too.
			'no-unused-vars': 'off',
			'vue/no-unused-vars': ['error', { ignorePattern: '^_' }],
			// A component a template uses is imported: one that isn't shows nothing, and only a
			// warning in the browser's console says so. The router's are registered by the app.
			'vue/no-undef-components': ['error', { ignorePatterns: ['^Router(Link|View)$'] }],
		},
	},
	{
		// A ref's value read once doesn't follow it: a view that passed its address's value kept
		// the first collection's pages under the next one's title. It sees refs made in the same
		// file, not ones a composable or store hands over.
		files: ['**/*.{ts,vue}'],
		plugins: { vue: pluginVue },
		rules: { 'vue/no-ref-object-reactivity-loss': 'error' },
	},
])
