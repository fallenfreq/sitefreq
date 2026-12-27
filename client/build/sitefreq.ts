// The platform's build setup, which a site's Vite config uses as its plugins: `sitefreq()`. It
// builds the platform's code with the site's, adds what every page needs to the site's
// index.html, and brings the platform's own public files. In this repo Node loads it as it is, so
// its imports name their files' endings; a package ships it built (dist/build.js, at the same depth,
// so `../public` holds in both).
import { DARK_MODE_KEPT_AS, DARK_THEME_CLASS } from '@sitefreq/shared/darkMode'
import { STAMP_FILE, STAMP_META } from '@sitefreq/shared/stamp'
import {
	DARK_THEME_PROPERTY,
	LIGHT_THEME_PROPERTY,
	STYLESHEET_PATH,
	THEMES_ON_PROPERTY,
} from '@sitefreq/shared/stylesheet'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
	normalizePath,
	type HtmlTagDescriptor,
	type Plugin,
	type PluginOption,
	type ResolvedConfig,
} from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import docs from '../plugins/docs.ts'
import { piniaHMRPlugin } from '../plugins/piniaHMR.ts'

const fromHere = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
// Self-hosted. Google's hosted icon font is the alternative: its stylesheet in place of this
// preload, naming the icons it loads (`icon_names=`). The file the stylesheet names, which is in
// the source in this repo and among the built files in a package: its export says which.
const ICON_FONT = fileURLToPath(import.meta.resolve('@sitefreq/client/iconFont'))

const TEXT_FONTS =
	'https://fonts.googleapis.com/css2?family=Source+Sans+Pro:ital,wght@0,400;0,700;1,400;1,700&family=Lora:ital,wght@0,400;0,700;1,400&family=Source+Code+Pro:wght@400;700&display=swap'

// Puts the page in its light or dark theme before anything is drawn: the site's, as its stylesheet
// says, or the person's own; light or dark as last chosen in this browser, else as the device asks. The dark mode store
// takes over once the app starts, and works it out the same way.
const FIRST_THEME = `{
	const style = getComputedStyle(document.documentElement)
	const said = (property) => style.getPropertyValue(property).trim()
	const on = said('${THEMES_ON_PROPERTY}').split(' ')
	const siteLight = said('${LIGHT_THEME_PROPERTY}')
	// One from before it said the two, or that didn't load.
	const isDarkOn = on.includes('${DARK_THEME_CLASS}') || on[0] === ''
	const siteDark = siteLight ? said('${DARK_THEME_PROPERTY}') : isDarkOn ? '${DARK_THEME_CLASS}' : ''
	let kept
	try { kept = JSON.parse(localStorage.getItem('${DARK_MODE_KEPT_AS}')) } catch {}
	const asked = matchMedia('(prefers-color-scheme: dark)').matches
	const isDark = typeof kept?.isDark === 'boolean' ? kept.isDark : asked
	const ownOr = (own, site) => (own && on.includes(own) ? own : site)
	let light = ownOr(kept?.ownLight, siteLight)
	let dark = ownOr(kept?.ownDark, siteDark)
	if (light === dark) [light, dark] = [siteLight, siteDark]
	const theme = isDark && dark ? dark : light
	// The page has the main theme, the first, without its class.
	if (theme && theme !== on[0]) document.documentElement.classList.add(theme)
}`

// The address the dev server gives a file, as Vite writes it in a stylesheet (its `fileToDevUrl`,
// not exported): from the site's folder for a file inside it, as an installed package's are, else
// /@fs/ and its path, as this repo's source is to its sites. Vite adds the site's base to it, as to
// any address in the page starting with `/`.
function devAddress({ root }: ResolvedConfig, file: string): string {
	const fromRoot = path.relative(root, file)
	const inRoot = !fromRoot.startsWith('..') && !path.isAbsolute(fromRoot)
	return inRoot ? `/${normalizePath(fromRoot)}` : `/@fs${normalizePath(file)}`
}

// Where the build goes, how the dev server reaches the API, and what every page's head holds.
function platformPage(): Plugin {
	return {
		name: 'sitefreq:page',
		config: () => ({
			// In dev, the stylesheet, the API and signing in live on the wrangler server (8788):
			// Vite's server passes them on, so the page calls its own origin in both modes. Live,
			// the site's Worker serves them all on one origin. The API and signing in keep the Host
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
				// Into the site's dist/, which its Worker serves (its wrangler.toml). Emptied only when
				// told (the site's build: --emptyOutDir): the watch build leaves the old files for tabs
				// still open.
				emptyOutDir: false,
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
				const iconFont = server
					? devAddress(server.config, ICON_FONT)
					: path.relative(path.dirname(filename), ICON_FONT)
				return [
					// Above the inline script, which holds the app's start until it has loaded: Safari
					// otherwise can start the app first, and the colour fades then play from no theme.
					{ tag: 'link', attrs: { rel: 'stylesheet', href: STYLESHEET_PATH } },
					{ tag: 'script', children: FIRST_THEME },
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
				].map((tag) => ({ ...tag, injectTo: 'head' }))
			},
		},
	}
}

// The build's stamp (T-201's "The stamp"): made as each build starts, so each watch build in dev
// makes a new one, and written in the page's HTML and in a file among the built files. In the HTML
// rather than a script, so a new stamp renames no script.
function buildStamp(): Plugin {
	let stamp = ''
	return {
		name: 'sitefreq:stamp',
		buildStart() {
			stamp = Date.now().toString()
		},
		transformIndexHtml: () => [
			{ tag: 'meta', attrs: { name: STAMP_META, content: stamp }, injectTo: 'head' },
		],
		generateBundle() {
			this.emitFile({ type: 'asset', fileName: STAMP_FILE, source: stamp })
		},
	}
}

export function sitefreq(): PluginOption[] {
	return [
		platformPage(),
		buildStamp(),
		piniaHMRPlugin(),
		// The public docs, for the platform's source, which only this repo's sites build. A package's
		// built code holds them already (tsdown.config.ts) and never asks for them, so for an
		// installed site this does nothing (its dev server's watch on a folder that isn't there
		// included).
		docs(fromHere('../../docs')),
		vue(),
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
