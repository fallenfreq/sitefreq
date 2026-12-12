import { docReaders } from '@sitefreq/design-system/docs'
import { isPublicDoc, isSiteDoc } from '@sitefreq/shared/docs'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

// The public docs of the site's /docs, built in as `virtual:public-docs`: each doc's path in docs/,
// its readers and its source; and the names of the docs at the repo's root, which a citation's
// bare name finds first (design-system/docs.ts, citedDoc). The maintainers' docs never enter the client's
// build, whose files anyone can fetch; the API keeps them (api/scripts/maintainerDocs.ts).

const VIRTUAL = 'virtual:public-docs'

export default function docs(docsFolder: string): Plugin {
	const root = path.resolve(docsFolder)
	let building = false
	return {
		name: 'docs',
		configResolved: (config) => void (building = config.command === 'build'),
		// The dev server watches the folder itself, as it reads a watched file as an import, which a
		// folder can't be: a doc added or removed reloads the list.
		configureServer(server) {
			server.watcher.add(root)
			const reload = (file: string) => {
				if (!file.startsWith(root + path.sep) || !file.endsWith('.md')) return
				const client = server.environments.client
				const found = client.moduleGraph.getModuleById('\0' + VIRTUAL)
				if (found) void client.reloadModule(found)
			}
			server.watcher.on('add', reload).on('unlink', reload)
		},
		resolveId: (id) => (id === VIRTUAL ? '\0' + VIRTUAL : undefined),
		load(id) {
			if (id !== '\0' + VIRTUAL) return undefined
			// Watching the folder too picks up a doc added while the build watches.
			if (building) this.addWatchFile(root)
			const files = fs
				.readdirSync(root, { recursive: true, encoding: 'utf8' })
				.map((file) => file.split(path.sep).join('/'))
				.filter(isSiteDoc)
				.sort()
			const docs = files.flatMap((file) => {
				const source = fs.readFileSync(path.join(root, file), 'utf8')
				this.addWatchFile(path.join(root, file))
				return isPublicDoc(source) ? [{ file, readers: docReaders(source), source }] : []
			})
			const rootDocs = fs
				.readdirSync(path.dirname(root))
				.filter((file) => file.endsWith('.md'))
				.sort()
			return `export const publicDocs = ${JSON.stringify(docs)}\nexport const rootDocs = ${JSON.stringify(rootDocs)}`
		},
	}
}
