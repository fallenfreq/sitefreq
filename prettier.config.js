/**
 * @see https://prettier.io/docs/configuration
 * @type {import("prettier").Config}
 */
const config = {
	semi: false,
	useTabs: true,
	tabWidth: 4,
	singleQuote: true,
	printWidth: 100,
	trailingComma: 'all',
	plugins: [
		'prettier-plugin-organize-imports',
		'prettier-plugin-multiline-arrays',
	],
	organizeImportsSkipDestructiveCodeActions: true,
	experimentalOperatorPosition: 'start',
	// ESLint refuses a trailing comma in JSON with comments.
	overrides: [{ files: '*.jsonc', options: { trailingComma: 'none' } }],
}

export default config
