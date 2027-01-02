// Lets Node load the editor's code as the client's build does (`node --import`): its files named
// without their ending (`./codeBlockExtension`), and its components (`.vue`) as empty ones, as no
// quick test draws one, but for the settings of the platform's page components, read from their types as the
// build does. Its `#/` paths Node reads itself (`imports` in package.json).
import { createRequire, registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const HAS_PAGE_COMPONENTS = '/src/config/editor/editorComponents.ts'
const TSCONFIG = fileURLToPath(new URL('../tsconfig.app.json', import.meta.url))
const pageComponents = new Set()

// Loaded only by a test that needs it, as TypeScript takes about a second to start.
const require = createRequire(import.meta.url)
const EMPTY = 'export default {}'
function withItsSettings(url) {
	const { settingsReaderOf } = require('../build/componentSettings/readSettings.ts')
	const { withSettings } = require('../build/componentSettings/plugin.ts')
	const file = fileURLToPath(url)
	return withSettings(file, EMPTY, settingsReaderOf(TSCONFIG).read(file))
}

registerHooks({
	resolve(specifier, context, next) {
		const resolved = (() => {
			try {
				return next(specifier, context)
			} catch (error) {
				if (!specifier.startsWith('.')) throw error
				return next(`${specifier}.ts`, context)
			}
		})()
		if (resolved.url.endsWith('.vue') && context.parentURL?.endsWith(HAS_PAGE_COMPONENTS))
			pageComponents.add(resolved.url)
		return resolved
	},
	load(url, context, next) {
		if (!url.endsWith('.vue')) return next(url, context)
		const source = pageComponents.has(url) ? withItsSettings(url) : EMPTY
		return { format: 'module', source, shortCircuit: true }
	},
})
