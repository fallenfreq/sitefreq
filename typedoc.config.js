// TypeDoc's settings for the site reference's code part (test/siteReference.mjs): the platform's
// public client entry, written as one Markdown page by typedoc-plugin-markdown.

/** @type {Partial<import('typedoc').TypeDocOptions & import('typedoc-plugin-markdown').PluginOptions>} */
const config = {
	entryPoints: ['client/src/index.ts'],
	tsconfig: 'client/tsconfig.app.json',
	plugin: ['typedoc-plugin-markdown'],
	// A folder of its own, which TypeDoc empties before writing: its default is ./docs. The
	// generator writes to a temporary folder; this is where `pnpm exec typedoc` writes.
	out: 'node_modules/.cache/site-reference',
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
	// A type's own fields in full (`SiteSettings & { title: string }`), not `object`.
	expandObjects: true,
	parametersFormat: 'list',
	interfacePropertiesFormat: 'list',
	typeDeclarationFormat: 'list',
	// Grouped by kind, TypeDoc's default, with no `@category`: the Markdown plugin numbers repeated
	// headings' anchors (`#title-1`) in that order, so its links land only while the page keeps it.
	validation: { notExported: true, notDocumented: true, invalidLink: true },
	treatValidationWarningsAsErrors: true,
}

export default config
