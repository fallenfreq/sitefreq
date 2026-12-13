// The platform's build setup, which a site's Vite config uses as its plugins: `sitefreq()`. It
// builds the platform's code with the site's, adds what every page needs to the site's
// index.html, and brings the platform's own public files. Node loads it as it is, so its imports
// name their files' endings.
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Components from 'unplugin-vue-components/vite'
import { normalizePath, type HtmlTagDescriptor, type Plugin, type PluginOption } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import docs from '../plugins/docs.ts'
import { piniaHMRPlugin } from '../plugins/piniaHMR.ts'
import touchFileAfterBuild from '../plugins/touchFileAfterBuild.ts'

const fromHere = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const SOURCE = fromHere('../src/')
// Self-hosted. Google's hosted icon font is the alternative: its stylesheet in place of this
// preload, naming the icons it loads (`icon_names=`).
const ICON_FONT = fromHere('../src/assets/MaterialSymbolsRounded.woff2')

const TEXT_FONTS =
	'https://fonts.googleapis.com/css2?family=Source+Sans+Pro:ital,wght@0,400;0,700;1,400;1,700&family=Lora:ital,wght@0,400;0,700;1,400&family=Source+Code+Pro:wght@400;700&display=swap'

// Where the build goes, how the dev server reaches the API, and what every page's head holds.
function platformPage(): Plugin {
	return {
		name: 'sitefreq:page',
		config: () => ({
			// In dev, the stylesheet, the API and signing in live on the wrangler server (8788):
			// Vite's server passes them on, so the page calls its own origin in both modes. Live,
			// Cloudflare Pages serves them all on one origin. The API and signing in keep the Host
			// the browser used: the server builds addresses and checks origins from it.
			server: {
				proxy: {
					'/styles': 'http://localhost:8788',
					'/trpc': { target: 'http://localhost:8788', changeOrigin: false },
					'/auth/': { target: 'http://localhost:8788', changeOrigin: false },
					'/maintainer-docs/': { target: 'http://localhost:8788', changeOrigin: false },
				},
			},
			build: {
				// Served by the API's Pages project, for now. Outside the site's folder, so Vite leaves
				// what's there unless told (the site's build: --emptyOutDir).
				outDir: fromHere('../../api/client_dist'),
				// The CSS minifier rewrites `(max-width: X)` as range syntax `(width <= X)` when the
				// target reads it (Chrome 104, Safari 16.4, Firefox 110); older browsers silently
				// drop the rule. A target below those keeps the old syntax.
				cssTarget: ['chrome87', 'edge88', 'firefox78', 'safari14'],
			},
		}),
		transformIndexHtml: {
			// Before Vite reads the page, so it builds the icon font's address as it builds the
			// page's own, the same file the font's CSS names, fetched once.
			order: 'pre',
			handler(_html, { filename, server }): HtmlTagDescriptor[] {
				// The dev server serves a file outside the site's folder at /@fs/ and its path.
				const iconFont = server
					? `/@fs${ICON_FONT}`
					: path.relative(path.dirname(filename), ICON_FONT)
				return [
					{
						// Dark from the first paint when the system asks for it (the dark mode store
						// takes over once the app starts).
						tag: 'script',
						children:
							"if (window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('theme-dark')",
					},
					{ tag: 'link', attrs: { rel: 'stylesheet', href: TEXT_FONTS } },
					{
						tag: 'link',
						attrs: {
							rel: 'preload',
							href: iconFont,
							as: 'font',
							type: 'font/woff2',
							crossorigin: 'anonymous',
						},
					},
					{ tag: 'link', attrs: { rel: 'stylesheet', href: '/styles/sf-system' } },
				].map((tag) => ({ ...tag, injectTo: 'head' }))
			},
		},
	}
}

export function sitefreq(): PluginOption[] {
	return [
		platformPage(),
		piniaHMRPlugin(),
		docs(fromHere('../../docs')),
		// wrangler pages dev doesn't reload when the built client changes, only when a function
		// does: touching one after each build makes it pick the new client up.
		touchFileAfterBuild(fromHere('../../api/functions/trpc/[[trpc]].js')),
		vue(),
		// The platform's templates use its components without importing them; a site's import
		// what they use.
		Components({
			dirs: [fromHere('../src/components')],
			dts: fromHere('../components.d.ts'),
			include: [
				new RegExp(`^${SOURCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*\\.vue($|\\?)`),
			],
		}),
		// The platform's public files (the editor's demo pictures), beside the site's own, at the
		// same addresses: the plugin keeps a file's folders as seen from the site, so they're
		// dropped. Its paths are globs, written with `/` (normalizePath).
		viteStaticCopy({
			targets: [
				{
					src: normalizePath(fromHere('../public/placeholders')),
					dest: 'placeholders',
					rename: { stripBase: true },
				},
			],
		}),
	]
}
