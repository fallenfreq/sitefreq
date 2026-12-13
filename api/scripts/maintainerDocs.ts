// Writes generated/maintainerDocs.js and its types: the docs only maintainers read
// (shared/docs.ts says which), by their path in docs/, each with its title and source. The
// server's /maintainer-docs/ (src/server/maintainerDocs.ts) imports it, so the docs go into the
// server's bundle and nowhere else: the built site's files are anyone's to fetch, whatever
// address checks the server makes. Run by the build; `pnpm dev` reruns it when a doc changes.
import { docTitle } from '@sitefreq/design-system/docs'
import { isPublicDoc, isSiteDoc } from '@sitefreq/shared/docs'
import fs from 'node:fs'
import path from 'node:path'

const docsFolder = path.resolve(import.meta.dirname, '../../docs')
const out = path.resolve(import.meta.dirname, '../generated/maintainerDocs.js')

// The type is written into the .d.ts below too: keep the two the same.
const docs: Record<string, { title: string; source: string }> = {}
for (const file of fs
	.readdirSync(docsFolder, { recursive: true, encoding: 'utf8' })
	.map((name) => name.split(path.sep).join('/'))
	.filter(isSiteDoc)
	.sort()) {
	const source = fs.readFileSync(path.join(docsFolder, file), 'utf8')
	if (!isPublicDoc(source)) docs[file] = { title: docTitle(source, file), source }
}

fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, `export default ${JSON.stringify(docs)}\n`)
fs.writeFileSync(
	out.replace(/\.js$/, '.d.ts'),
	'declare const docs: Record<string, { title: string; source: string }>\nexport default docs\n',
)
console.log(`Maintainer docs: ${Object.keys(docs).length} written to ${out}`)
