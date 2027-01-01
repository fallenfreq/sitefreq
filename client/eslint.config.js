import sitefreq, { publishedDependencies, strictTypes } from '@sitefreq/eslint-config'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'

// A menu row (SfMenuItem) is a direct child of its <li>, or of a group's <details> (its heading),
// or is a root of a component's template (SiteNavMenuLink), whose user puts it in an <li>; a
// <template> wrapper (v-if, v-for) between them is looked past.
const MENU_ROW = "VElement[rawName='SfMenuItem']"
const menuRowPlacement = [
	`:not(VElement[name=/^(li|details|template)$/]) > ${MENU_ROW}`,
	`:not(VElement[name=/^(li|details)$/], VDocumentFragment) > VElement[name='template'] > ${MENU_ROW}`,
].map((selector) => ({
	selector,
	message: 'A menu row (SfMenuItem) goes straight in an <li>, or in a <details> as its heading.',
}))

// A later setting of a rule replaces an earlier one, so every block builds its list here: the
// toolbar's lists more calls. A .vue file's template is checked by vue/no-restricted-syntax, its
// script by no-restricted-syntax.
const restrictedSyntax = (refusedCalls) => {
	const calls = refusedCalls.map((name) => ({
		selector: `CallExpression[callee.property.name='${name}']`,
		message:
			"Change a block's settings with updateAttributesAt: it keeps the block selected and the block's other settings.",
	}))
	return {
		'no-restricted-syntax': ['error', ...calls],
		'vue/no-restricted-syntax': ['error', ...calls, ...menuRowPlacement],
	}
}

export default defineConfig([
	...sitefreq,
	// Generated locally, ignored by git: the built component preview.
	globalIgnores(['preview/out'], 'Client ignores'),
	// The client is a package the platform publishes.
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], rules: publishedDependencies },
	{ files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'], languageOptions: { globals: globals.browser } },
	{
		// The client's code doesn't hold to the strict type rules yet (T-169): these are the ones it
		// breaks. The files held to them already are set again below.
		files: ['**/*.{js,mjs,cjs,ts,mts,cts,vue}'],
		rules: {
			'@typescript-eslint/consistent-type-assertions': 'off',
			'@typescript-eslint/method-signature-style': 'off',
			'@typescript-eslint/no-explicit-any': 'off',
			'@typescript-eslint/no-non-null-assertion': 'off',
		},
	},
	{
		files: ['**/*.vue'],
		rules: {
			'vue/multi-word-component-names': ['error', { ignores: ['Button', 'Tooltip'] }],
		},
	},
	{
		// The public entries bring the platform's global types to a site's type check (index.ts): a
		// file of declarations, not a module, so referenced by path.
		files: ['src/index.ts', 'src/start.ts'],
		rules: { '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }] },
	},
	{
		// Imports that have one place.
		files: ['**/*.{ts,vue}'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					paths: [
						// With its languages, it tells TipTap's code block it knows them all, which then asks
						// ours to colour one it can't, and it refuses the code.
						...['highlight.js', 'highlight.js/lib/common'].map((name) => ({
							name,
							message:
								"Each language's rules are imported in lowlight.ts (highlight.js/lib/languages/…).",
						})),
						{
							name: 'vue-router',
							importNames: ['onBeforeRouteLeave', 'onBeforeRouteUpdate'],
							message:
								'A page asks before it is left with useLeaveGuard (saving/leaveGuard.ts).',
						},
					],
				},
			],
		},
	},
	{
		// A block written anew (setNodeMarkup) loses its selection when selected whole; settings are
		// changed in place. A block's kind is changed with setNode or replaceWith: our copies of
		// TipTap's commands (blockCommands/), which use it as TipTap's do. A table's cells are made
		// headings with it (tableLines/), where every change sets the selection after.
		files: ['**/*.{ts,vue}'],
		ignores: ['src/editor/extensions/blockCommands/**', 'src/tableLines/**'],
		rules: restrictedSyntax(['setNodeMarkup']),
	},
	{
		// The toolbar's tools; the slash menu still puts in a new video with setYoutubeVideo.
		files: [
			'src/components/editor/toolbar/**/*.{ts,vue}',
			'src/editor/extensions/floatingToolbar/**/*.{ts,vue}',
		],
		rules: restrictedSyntax([
			'setNodeMarkup',
			'updateAttributes',
			'resetAttributes',
			'setYoutubeVideo',
		]),
	},
	{
		// The rules, the page reader and CSSTree are a file of their own, loaded once the editor is
		// open (pageWarnings.ts), and parse5 one loaded with the code view (codeViewCursor.ts):
		// elsewhere only their types are imported, or the editor's own file would carry them.
		files: ['src/**/*.{ts,vue}'],
		ignores: ['src/editor/pageRules.ts', 'src/editor/readPage.ts'],
		rules: {
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'**/pageRules',
								'**/readPage',
								'@sitefreq/shared/validator',
								'@sitefreq/shared/validator/**',
							],
							allowTypeImports: true,
							message:
								'Loaded on its own once the editor is open: import its types only.',
						},
						{
							group: ['parse5'],
							allowTypeImports: true,
							message:
								'Loaded with the code view (codeViewCursor.ts): import its types only.',
						},
						{
							group: ['@sitefreq/api/buildWarnings'],
							allowTypeImports: true,
							message:
								"Holds zod, and the app's start-up code, which every visitor loads, reads it: import its types only.",
						},
					],
				},
			],
		},
	},
	{
		// Held as strictly as the validator: what it reads from the page, the code view's cursor, and
		// newer modules.
		files: [
			'src/editor/readPage.ts',
			'src/editor/componentBoxes.ts',
			'src/editor/pageRules.ts',
			'src/editor/codeViewCursor.ts',
			'src/editor/extensions/ownLook.ts',
			'src/editor/extensions/pageWarnings.ts',
			'src/editor/extensions/blockCommands/**',
			'src/tableControls/**',
			'src/tableLines/**',
			'test/**/*.mjs',
		],
		rules: strictTypes,
	},
])
