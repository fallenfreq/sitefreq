// Keeps each component's settings on it as it's built, after Vue's plugin, as Storybook does its docs: the
// site's build, its dev server and the client package's own build (tsdown.config.ts) all use it.
// The component is the module's default export, found by parsing: in development the Vue plugins write a
// TypeScript component with a scoped style over several lines.
import { KEPT_AS, type ComponentSettings } from '@sitefreq/shared/componentSettings'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseSync, type Plugin, type ViteDevServer } from 'vite'
import { fileChanged, settingsReaderOf } from './readSettings.ts'

/** A built component's code with its settings on it, dropped with a component nothing uses. */
export function withSettings(
	file: string,
	code: string,
	settings: ComponentSettings,
): string | null {
	// The Vue plugins hand on JavaScript, whatever the component's script is written in.
	const exported = parseSync(file, code, { lang: 'js' }).program.body.find(
		(node) => node.type === 'ExportDefaultDeclaration',
	)
	if (!exported) return null
	// From the keyword on, so the Vue plugins' `/* @__PURE__ */` before the component stays on it:
	// the parser leaves comments out of the component's own place.
	const from = code.indexOf('default', exported.start) + 'default'.length
	const { end } = exported.declaration
	const kept = JSON.stringify({ [KEPT_AS]: settings })
	return `${code.slice(0, from)} /*#__PURE__*/Object.assign(${code.slice(from, end)}, ${kept})${code.slice(end)}`
}

export function componentSettings(projectRoot = '.'): Plugin {
	let tsconfig = join(resolve(projectRoot), 'tsconfig.app.json')
	let server: ViteDevServer | undefined
	// What each was last given, in the dev server.
	const given = new Map<string, string>()
	return {
		name: 'sitefreq:component-settings',
		configResolved: ({ root }) => void (tsconfig = join(root, 'tsconfig.app.json')),
		configureServer: (made) => void (server = made),
		watchChange(file, { event }) {
			if (/\.(vue|ts)$/.test(file)) fileChanged(tsconfig, file, event === 'delete')
		},
		transform: {
			filter: { id: /\.vue$/ },
			handler(code, file) {
				if (!existsSync(tsconfig))
					return this.error(
						`There's no ${tsconfig}, whose TypeScript settings the components' settings are read by`,
					)
				const { from, ...settings } = settingsReaderOf(tsconfig).read(file)
				// A build that watches rebuilds a component as a type it takes from elsewhere changes.
				for (const source of from)
					if (!source.includes('/node_modules/')) this.addWatchFile(source)
				const made = withSettings(file, code, settings)
				if (made === null)
					return this.error(`${file} has no default export to keep settings on`)
				// The editor is made with them as the app starts.
				const now = JSON.stringify(settings)
				if (server && (given.get(file) ?? now) !== now)
					server.ws.send({ type: 'full-reload' })
				given.set(file, now)
				return { code: made, map: null }
			},
		},
	}
}
