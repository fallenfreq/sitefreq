// What the client's package ships (T-247): its app code and its build setup, built into dist/. Only
// a pack builds it, after the client's type check (`prepack`); in this repo, sites use the source.
import { readFile } from 'node:fs/promises'
import { defineConfig, type Rolldown, type UserConfig } from 'tsdown'
import Vue from 'unplugin-vue/rolldown'

// Vite's `?raw`, which the built code can't leave to the site's Vite: its file isn't shipped. The
// file's text becomes the import's default export.
const RAW = '?raw'
const rawText: Rolldown.Plugin = {
	name: 'sitefreq:raw',
	resolveId: {
		filter: { id: /\?raw$/ },
		async handler(id, importer) {
			const file = await this.resolve(id.slice(0, -RAW.length), importer)
			return file && `${file.id}${RAW}`
		},
	},
	load: {
		filter: { id: /\?raw$/ },
		handler: async (id) =>
			`export default ${JSON.stringify(await readFile(id.slice(0, -RAW.length), 'utf8'))}`,
	},
}

// Our own files: relative, `#/`, absolute once resolved, and a plugin's own (`\0`, Vue's helper).
const OWN_FILE = /^(\.|#\/|\/|\0)/

// What both builds share.
const shared = {
	outDir: 'dist',
	fixedExtension: false,
	// Only our own files are joined: every other import stays an import, for the site to install
	// or, as `virtual:public-docs`, for its Vite to make.
	deps: { neverBundle: (id: string) => !OWN_FILE.test(id) },
} satisfies UserConfig

export default defineConfig([
	{
		...shared,
		// The app, for the browser. The site's Vite builds it on, as its own code: it fills in
		// `import.meta.env` with the site's values, builds the stylesheets the code imports, and
		// resolves what only it can (`virtual:public-docs`, a library's file `?url`).
		entry: { index: './src/index.ts' },
		platform: 'browser',
		tsconfig: './tsconfig.app.json',
		plugins: [Vue({ isProduction: true }), rawText],
		// One stylesheet per lazily loaded part, as Vite makes them, each imported by its code.
		css: { inject: true, splitting: true },
		// Beside the stylesheet that names it (`url(./MaterialSymbolsRounded.woff2)`).
		copy: ['src/assets/MaterialSymbolsRounded.woff2'],
		// The pack runs the client's own type check first (`prepack`), so this one is off.
		dts: { tsc: { vue: true } },
	},
	{
		...shared,
		// The build setup, `sitefreq()`, which Node loads with the site's Vite config.
		entry: { build: './build/sitefreq.ts' },
		platform: 'node',
		tsconfig: './tsconfig.node.json',
		dts: true,
	},
])
