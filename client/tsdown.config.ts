// What the client's package ships (T-247): its app code and its build setup, built into dist/. Only
// a pack builds it (`prepack`); in this repo, sites use the source.
import { readFile } from 'node:fs/promises'
import { defineConfig, type Rolldown, type UserConfig } from 'tsdown'
import Vue from 'unplugin-vue/rolldown'
import docs from './plugins/docs.ts'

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

// The drawing realm's Worker is an entry of its own (realm.js), as the site's Vite builds it as a
// worker from the code that starts it: there, its address names the built file.
const REALM_ADDRESS = "new URL('./realm.ts', import.meta.url)"
const realmAddress: Rolldown.Plugin = {
	name: 'sitefreq:realm-address',
	transform: {
		filter: { id: /[\\/]drawing[\\/]redraw\.ts$/ },
		handler(code) {
			if (!code.includes(REALM_ADDRESS))
				throw new Error(
					`drawing/redraw.ts no longer starts its realm with ${REALM_ADDRESS}`,
				)
			return code.replace(REALM_ADDRESS, "new URL('./realm.js', import.meta.url)")
		},
	},
}

// The browser's calls, which the realm's build swaps for its own (build/sitefreq.ts): a file of
// their own, by name, so the site's Vite can tell them apart, as an entry's own module may be put
// in a chunk shared with others. The realm's own calls are an entry, so they keep every export.
const APP_CALLS_FILE = 'trpc'

// Our own files: relative, `#/`, absolute once resolved, a plugin's own (`\0`, Vue's helper), and
// the public docs.
const OWN_FILE = /^(\.|#\/|\/|\0|virtual:public-docs$)/

// What both builds share.
const shared = {
	outDir: 'dist',
	fixedExtension: false,
	// Only our own files are joined: every other import stays an import, for the site to install.
	deps: { neverBundle: (id: string) => !OWN_FILE.test(id) },
} satisfies UserConfig

export default defineConfig([
	{
		...shared,
		// The app, for the browser. The site's Vite builds it on, as its own code: it fills in
		// `import.meta.env` with the site's values, builds the stylesheets the code imports, and
		// resolves a library's file `?url`. The public docs are built in here, from this repo's
		// docs/, by the plugin a site's Vite runs on the source: the package holds no docs folder.
		// Every entry in one build, so the modules they share are one copy (a chunk of their own).
		entry: {
			index: './src/index.ts',
			start: './src/start.ts',
			realm: './src/drawing/realm.ts',
			realmCalls: './src/drawing/realmCalls.ts',
		},
		outputOptions: {
			codeSplitting: {
				// The module alone, not with what it imports.
				includeDependenciesRecursively: false,
				groups: [{ name: APP_CALLS_FILE, test: /[\\/]src[\\/]trpc\.ts$/ }],
			},
			chunkFileNames: ({ name }) =>
				name === APP_CALLS_FILE ? '[name].js' : '[name]-[hash].js',
		},
		platform: 'browser',
		tsconfig: './tsconfig.app.json',
		// A production build only under `NODE_ENV=production`, which the build script sets, as Vite
		// does for a build (tsdown doesn't): it chooses Vue's template compiler as well as the Vue
		// plugin's mode. The development compiler keeps template comments, and a component with one
		// beside its template's top element drops what's passed to it in a site's build (T-298).
		plugins: [Vue(), rawText, docs('../docs'), realmAddress],
		// One stylesheet per lazily loaded part, as Vite makes them, each imported by its code.
		css: { inject: true, splitting: true },
		copy: [
			// Beside the stylesheet that names it (`url(./MaterialSymbolsRounded.woff2)`).
			'src/assets/MaterialSymbolsRounded.woff2',
			// The licences of what the built code holds that isn't under the client's own: the icon
			// font, the copies of TipTap's commands, and the spec's pages among the docs.
			{
				from: 'src/assets/MaterialSymbolsRounded.LICENSE.txt',
				to: 'dist/licenses',
				rename: 'material-symbols-Apache-2.0.txt',
			},
			{
				from: 'src/editor/extensions/blockCommands/LICENSE.md',
				to: 'dist/licenses',
				rename: 'tiptap-MIT.txt',
			},
			{
				from: '../docs/design-system/CC-BY-4.0.txt',
				to: 'dist/licenses',
				rename: 'design-system-spec-CC-BY-4.0.txt',
			},
		],
		// Not type-checked, as builds never are: GitHub's checks type-check the client on every push.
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
