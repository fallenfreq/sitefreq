// TypeDoc's settings for the site reference's code part (test/siteReference.mjs): the platform's
// public client entry, written as one Markdown page by typedoc-plugin-markdown.

/** @type {Partial<import('typedoc').TypeDocOptions & import('typedoc-plugin-markdown').PluginOptions>} */
const config = {
	entryPoints: ['client/src/index.ts'],
	tsconfig: 'client/tsconfig.app.json',
	plugin: ['typedoc-plugin-markdown'],
	// The type check is pnpm typecheck's; TypeDoc can't read .vue files, which it would report.
	skipErrorChecking: true,
	readme: 'none',
	router: 'module',
	entryFileName: 'site-reference.md',
	hidePageTitle: true,
	hidePageHeader: true,
	hideBreadcrumbs: true,
	disableSources: true,
	useCodeBlocks: true,
	parametersFormat: 'list',
	interfacePropertiesFormat: 'list',
	typeDeclarationFormat: 'list',
	// Grouped by what each export is for (its `@category`), not by its kind.
	categorizeByGroup: false,
	categoryOrder: [
		'Startup and settings',
		'Page components',
		'Nav and signing in',
		'Asking and telling',
		'The API',
		'Keys and dark mode',
		'*',
	],
	validation: { notExported: true, notDocumented: true, invalidLink: true },
	treatValidationWarningsAsErrors: true,
}

export default config
