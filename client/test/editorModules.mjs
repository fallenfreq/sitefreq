// Lets Node load the editor's code as the client's build does (`node --import`): its files named
// without their ending (`./codeBlockExtension`), and its components (`.vue`) as empty ones, as no
// quick test draws one. Its `#/` paths Node reads itself (`imports` in package.json).
import { registerHooks } from 'node:module'

registerHooks({
	resolve(specifier, context, next) {
		try {
			return next(specifier, context)
		} catch (error) {
			if (!specifier.startsWith('.')) throw error
			return next(`${specifier}.ts`, context)
		}
	},
	load(url, context, next) {
		if (url.endsWith('.vue'))
			return { format: 'module', source: 'export default {}', shortCircuit: true }
		return next(url, context)
	},
})
