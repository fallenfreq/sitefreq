// The platform's build setup, which a site's Vite config uses as its plugins: `sitefreq()`. It
// builds the platform's code with the site's, adds what every page needs to the site's
// index.html, and brings the platform's own public files. In this repo Node loads it as it is, so
// its imports name their files' endings; a package ships it built (dist/build.js, at the same depth,
// so `../public` holds in both).
import { APP_ROUTES_FILE, SERVER_WORDS } from '@sitefreq/shared/appRoutes'
import { DARK_MODE_KEPT_AS, DARK_THEME_CLASS } from '@sitefreq/shared/darkMode'
import {
	APP_LOADING_ID,
	BEING_UPDATED,
	COULD_NOT_LOAD,
	FIRST_LOAD_ROUND_KEPT_AS,
} from '@sitefreq/shared/firstLoad'
import { NONCE_PLACEHOLDER } from '@sitefreq/shared/pageDocument'
import { STAMP_FILE, STAMP_META } from '@sitefreq/shared/stamp'
import {
	DARK_THEME_PROPERTY,
	LIGHT_THEME_PROPERTY,
	STYLESHEET_PATH,
	THEMES_ON_PROPERTY,
} from '@sitefreq/shared/stylesheet'
import vue from '@vitejs/plugin-vue'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
	build,
	normalizePath,
	type HtmlTagDescriptor,
	type Plugin,
	type PluginOption,
	type ResolvedConfig,
	type ServerOptions,
} from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import docs from '../plugins/docs.ts'
import { piniaHMRPlugin } from '../plugins/piniaHMR.ts'
import { componentSettings } from './componentSettings/plugin.ts'

const fromHere = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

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

// Until the app starts, while the site's page says "Loading…" (its APP_LOADING_ID), code of the app's
// that fails to load reloads the page, as a new deploy reaches Cloudflare's servers one by one for a
// minute or so (T-325): 1 s, doubling, at most 15 s apart, for up to 2 minutes, then the page says
// it couldn't load. From the second reload on it says it's being updated, from its first paint. An
// error thrown in the code, or no connection, says it couldn't load at once. Counted: a module
// script at this site's address that fails to load, an error thrown in a file at this site's
// address, and code the app asks for that doesn't load (Vite's vite:preloadError). Not a script of
// any other kind failing to load (Cloudflare's own, which an ad blocker may refuse), another
// site's, or a script written in the page. A page drawn ahead of time, or the app once started, is
// left to the app (start.ts). The reloads are counted per tab, in sessionStorage; the app clears
// them once it's shown.
const FIRST_LOAD = `{
	const settings = ${JSON.stringify({
		keptAs: FIRST_LOAD_ROUND_KEPT_AS,
		messageId: APP_LOADING_ID,
		couldNotLoad: COULD_NOT_LOAD,
		beingUpdated: BEING_UPDATED,
		firstWait: 1000,
		longestWait: 15_000,
		longestRound: 120_000,
		leftAfter: 60_000,
	})}
	const keep = (round) => {
		try {
			if (round) sessionStorage.setItem(settings.keptAs, JSON.stringify(round))
			else sessionStorage.removeItem(settings.keptAs)
			return true
		} catch {
			return false
		}
	}
	let round = null
	try { round = JSON.parse(sessionStorage.getItem(settings.keptAs)) } catch {}
	// A reload waits at most 15 s: one asked for over a minute ago was left (a tab come back from
	// its history), and its round is over.
	if (!(typeof round?.since === 'number' && typeof round.last === 'number' && typeof round.tries === 'number' && Date.now() - round.last < settings.leftAfter)) {
		round = null
		keep(null)
	}
	const message = () => document.getElementById(settings.messageId)
	// At once, not after the site's page has hidden it a moment: its animations in #app that end
	// are finished (one that never ends, a spinner, can't be).
	const say = (element, words) => {
		element.textContent = words
		for (const animation of element.closest('#app')?.getAnimations({ subtree: true }) ?? [])
			if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish()
	}
	const giveUp = (element) => {
		keep(null)
		say(element, settings.couldNotLoad)
	}
	// Once the page is read, its "Loading…" is there, text and all, before the app's code runs.
	if (round?.tries >= 2) {
		const sayBeingUpdated = () => {
			const element = message()
			if (element) say(element, settings.beingUpdated)
		}
		if (document.readyState === 'loading')
			document.addEventListener('readystatechange', sayBeingUpdated, { once: true })
		else sayBeingUpdated()
	}
	// Once a load: its other failures change nothing.
	let failedOnce = false
	const failed = (isMissing) => {
		const element = message()
		if (!element || failedOnce) return
		failedOnce = true
		if (!isMissing || !navigator.onLine) return giveUp(element)
		const now = Date.now()
		const next = { since: round?.since ?? now, last: now, tries: (round?.tries ?? 0) + 1 }
		if (now - next.since >= settings.longestRound || !keep(next)) return giveUp(element)
		if (next.tries >= 2) say(element, settings.beingUpdated)
		setTimeout(() => {
			const element = message()
			if (!element) return
			if (!navigator.onLine) return giveUp(element)
			location.reload()
		}, Math.min(settings.firstWait * 2 ** (next.tries - 1), settings.longestWait))
	}
	addEventListener(
		'error',
		(event) => {
			const { target } = event
			const thrown = event instanceof ErrorEvent
			const from = thrown
				? event.filename
				: target instanceof HTMLScriptElement && target.type === 'module'
					? target.src
					: ''
			if (!from) return
			const url = new URL(from)
			if (url.origin === location.origin && url.pathname !== location.pathname) failed(!thrown)
		},
		true,
	)
	addEventListener('vite:preloadError', () => failed(true))
}`

// Holds the app's start until every stylesheet of the page is in. By the HTML standard a module script
// waits for them by itself; Safari doesn't (WebKit bug 261655), and the app then measured, scrolled and
// faded in a page without its styles. A script written in the page does wait for those above it, and
// the app for the script. It says something, as a browser passes over an empty one.
const STYLES_FIRST = '/* The app starts once the styles above are in. */'

// Where `wrangler dev` runs the site's Worker, as the site's Wrangler config says. Wrangler is loaded
// only when asked, so a build doesn't wait for it.
async function workerAddress(siteRoot: string): Promise<string> {
	const { unstable_readConfig } = await import('wrangler')
	// `script` is only where the search for the config starts (its folder, then those above): the
	// site's, not the folder Vite was started from.
	const { dev } = unstable_readConfig(
		{ script: join(siteRoot, 'index.html') },
		{ hideWarnings: true },
	)
	// 8787 is Wrangler's own default, which its config leaves out.
	return `http://localhost:${dev.port ?? 8787}`
}

// In dev, what the server answers itself (the stylesheet, the API, signing in, uploaded pictures) lives on the site's
// Worker: Vite's server passes it on, so the page calls its own origin in both modes. Live, the
// Worker serves them all on one origin. They keep the Host the browser used: the server builds
// addresses and checks origins from it. Matched as a pattern (Vite takes a key starting `^` as one),
// so the word's address itself is passed on too (`/problem-reports`), not only those below it.
const toWorker = (target: string): NonNullable<ServerOptions['proxy']> =>
	Object.fromEntries(
		Object.values(SERVER_WORDS).map((word) => [
			`^/${word}(?:[/?]|$)`,
			{ target, changeOrigin: false },
		]),
	)

// Where the build goes, how the dev server reaches the API, and what every page's head holds.
function platformPage(): Plugin {
	return {
		name: 'sitefreq:page',
		config: async ({ root = '.' }, { command }) => ({
			server:
				command === 'serve' ? { proxy: toWorker(await workerAddress(resolve(root))) } : {},
			// Every script and stylesheet of the page gets this nonce, which the server swaps for each
			// answer's own: the page's security policy allows scripts by it (T-279).
			html: { cspNonce: NONCE_PLACEHOLDER },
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
			// Before Vite adds the app's code and styles to the head, so these come above them.
			order: 'pre',
			handler(): HtmlTagDescriptor[] {
				const head = [
					// Above the script that reads the site's themes from it.
					{ tag: 'link', attrs: { rel: 'stylesheet', href: STYLESHEET_PATH } },
					{ tag: 'script', children: FIRST_THEME },
					// Above the app's code, so it hears that code fail to load.
					{ tag: 'script', children: FIRST_LOAD },
					{ tag: 'link', attrs: { rel: 'stylesheet', href: TEXT_FONTS } },
				].map((tag): HtmlTagDescriptor => ({ ...tag, injectTo: 'head' }))
				return [...head, { tag: 'script', children: STYLES_FIRST, injectTo: 'body' }]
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

// ─── The drawing realm (T-279) ─────────────────────────────────────────
// A Web Worker an admin's page starts (src/drawing/realm.ts), built with the site by Vite's own
// worker import. A build doesn't give a worker the site's plugins, so it gets its own: Vue's, the
// components' settings, the public docs, and these four.

// The realm's calls, in place of the browser's: wherever the app imports trpc.ts, the realm gets
// realmCalls.ts, which reads signed out and refuses calls while it draws. By the file it resolves to,
// so a relative import and `#/trpc` are both caught.
// A package ships them built, beside this file (tsdown.config.ts); in this repo they're the source.
const builtOrSource = (built: string, source: string) =>
	existsSync(fromHere(built)) ? fromHere(built) : fromHere(source)
const APP_CALLS = builtOrSource('./trpc.js', '../src/trpc.ts')
const REALM_CALLS = builtOrSource('./realmCalls.js', '../src/drawing/realmCalls.ts')
function realmCalls(): Plugin {
	return {
		name: 'sitefreq:realm-calls',
		enforce: 'pre',
		resolveId: {
			filter: { id: /trpc(\.[jt]s)?$/ },
			async handler(source, importer, options) {
				const resolved = await this.resolve(source, importer, {
					...options,
					skipSelf: true,
				})
				return resolved && normalizePath(resolved.id) === normalizePath(APP_CALLS)
					? REALM_CALLS
					: null
			},
		},
	}
}

// The site's settings, which the realm draws with: its src/site.ts (docs/sites.md, "Its settings").
const SITE_SETTINGS = 'virtual:sitefreq/site'
function siteSettings(): Plugin {
	let root = '.'
	return {
		name: 'sitefreq:site-settings',
		configResolved: (config) => void (root = config.root),
		resolveId: {
			filter: { id: new RegExp(`^${SITE_SETTINGS}$`) },
			handler: () => join(root, 'src/site.ts'),
		},
	}
}

// TipTap's isiOS() reads `document` unguarded on a Mac, and the realm has none: guarded as its
// isMacOS() guards `navigator`, until TipTap fixes it (ueberdosis/tiptap#9146). The realm is the
// only place it runs without a document. An isiOS() without the unguarded check fails the build:
// TipTap's code changed, and the guard may be needed no more.
const TOUCH_CHECK = '"ontouchend" in document'
const GUARDED_TOUCH_CHECK = `typeof document !== "undefined" && ${TOUCH_CHECK}`
function guardIsiOS(): Plugin {
	return {
		name: 'sitefreq:tiptap-isios',
		transform: {
			filter: { id: /[\\/]@tiptap[\\/]core[\\/]/, code: 'function isiOS(' },
			handler(code, id) {
				if (!code.includes(TOUCH_CHECK) || code.includes(GUARDED_TOUCH_CHECK))
					this.error(
						`TipTap's isiOS() in ${id} changed, so the drawing realm's guard can't be added to it: check whether ueberdosis/tiptap#9146 is fixed, and if so remove this plugin`,
					)
				return code.replaceAll(TOUCH_CHECK, GUARDED_TOUCH_CHECK)
			},
		},
	}
}

// The realm only draws HTML, and fetches no stylesheet: those it imports are the page's, which the
// site's own build writes already.
function realmWithoutStyles(): Plugin {
	return {
		name: 'sitefreq:realm-without-styles',
		// After Vite's own, which writes the realm's stylesheet late.
		generateBundle: {
			order: 'post',
			handler(_options, bundle) {
				for (const [fileName, file] of Object.entries(bundle))
					if (file.type === 'asset' && fileName.endsWith('.css')) delete bundle[fileName]
			},
		},
	}
}

function drawingRealm(): Plugin {
	return {
		name: 'sitefreq:drawing-realm',
		config: () => ({
			worker: {
				format: 'es',
				// One file: WebKit loads a module worker's own script again when a chunk it loads later
				// imports it, which made a second copy of its calls, and of its listener.
				rolldownOptions: { output: { codeSplitting: false } },
				plugins: () => [
					realmCalls(),
					siteSettings(),
					guardIsiOS(),
					realmWithoutStyles(),
					docs(fromHere('../../docs')),
					vue(),
					componentSettings(),
				],
			},
		}),
	}
}

// ─── The app's routes (T-303) ─────────────────────────────────────────
// The server answers before the app starts, so it reads the app's routes, the platform's and the
// site's, from a file among the built files (APP_ROUTES_FILE), to match an address as the app does.
// Made by running the site's settings (its src/site.ts) in Node: built for Node with the site's own
// config, as tools that draw a Vue site ahead of time (VitePress, vite-ssg) run its code, then
// imported. The platform's client is built in rather than handed to Node, which can't import the
// stylesheets its code imports.
const APP_ROUTES_WRITER = builtOrSource('./appRoutesFile.js', '../src/router/appRoutesFile.ts')
const APP_ROUTES_ENTRY = 'virtual:sitefreq/app-routes'
const RESOLVED_APP_ROUTES_ENTRY = `\0${APP_ROUTES_ENTRY}`
const APP_ROUTES_BUILT = 'app-routes.mjs'

// The one module the build for Node starts from: the site's settings, and what writes the file from
// them, kept apart so a route the platform refuses is told from settings Node can't run. Its only
// one: a site's own entries, which Vite would add to it, are left out.
function appRoutesEntry(sitePath: string): Plugin {
	return {
		name: 'sitefreq:app-routes-entry',
		options: (options) => ({ ...options, input: APP_ROUTES_ENTRY }),
		resolveId: {
			filter: { id: new RegExp(`^${APP_ROUTES_ENTRY}$`) },
			handler: () => RESOLVED_APP_ROUTES_ENTRY,
		},
		load: {
			filter: { id: new RegExp(`^\\0${APP_ROUTES_ENTRY}$`) },
			handler: () =>
				[
					`import { site } from ${JSON.stringify(sitePath)}`,
					`import { appRoutesFile } from ${JSON.stringify(APP_ROUTES_WRITER)}`,
					'export const write = () => appRoutesFile(site)',
				].join('\n'),
		},
	}
}

const failure = (error: unknown) => (error instanceof Error ? error.message : String(error))

function appRoutes(): Plugin {
	let config: ResolvedConfig | undefined
	let file = ''
	return {
		name: 'sitefreq:app-routes',
		// The site's build of its pages, once: not the build for Node it starts, which reads the same
		// config, nor a site's own builds for a server (Vite's environments).
		apply: 'build',
		applyToEnvironment: (environment) => environment.config.consumer === 'client',
		configResolved: (resolved) => void (config = resolved),
		async buildStart() {
			if (!config) this.error("The site's build gave no settings")
			// A folder of its own, so two builds of one site at once (a watch build and the checks')
			// keep apart, under the site's own node_modules, so what the built module imports is found
			// from there. Removed once imported.
			const folders = join(config.root, 'node_modules/.sitefreq-routes')
			await mkdir(folders, { recursive: true })
			const outDir = await mkdtemp(join(folders, 'build-'))
			const loading = `The site's settings couldn't be run: the build runs src/site.ts in Node (docs/sites.md, "Its settings").`
			let built: unknown
			try {
				await build({
					root: config.root,
					configFile: config.configFile ?? false,
					mode: config.mode,
					logLevel: 'error',
					plugins: [appRoutesEntry(join(config.root, 'src/site.ts'))],
					ssr: { noExternal: ['@sitefreq/client'] },
					build: {
						ssr: true,
						outDir,
						copyPublicDir: false,
						watch: null,
						rolldownOptions: {
							input: APP_ROUTES_ENTRY,
							output: { entryFileNames: APP_ROUTES_BUILT },
						},
					},
				})
				built = await import(pathToFileURL(join(outDir, APP_ROUTES_BUILT)).href)
			} catch (error) {
				this.error(`${loading} ${failure(error)}`)
			} finally {
				await rm(outDir, { recursive: true, force: true })
			}
			if (!(
				typeof built === 'object'
				&& built
				&& 'write' in built
				&& typeof built.write === 'function'
			))
				this.error(`${loading} It made no file of routes.`)
			// A route the platform refuses stops the build as it stops the app, saying why.
			const text: unknown = built.write()
			if (typeof text !== 'string') this.error(`${loading} It made no file of routes.`)
			file = text
		},
		generateBundle() {
			this.emitFile({ type: 'asset', fileName: APP_ROUTES_FILE, source: file })
		},
	}
}

export function sitefreq(): PluginOption[] {
	return [
		platformPage(),
		buildStamp(),
		appRoutes(),
		drawingRealm(),
		piniaHMRPlugin(),
		// The public docs, for the platform's source, which only this repo's sites build. A package's
		// built code holds them already (tsdown.config.ts) and never asks for them, so for an
		// installed site this does nothing (its dev server's watch on a folder that isn't there
		// included).
		docs(fromHere('../../docs')),
		vue(),
		componentSettings(),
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
