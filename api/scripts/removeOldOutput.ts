// Removes from dist/ what a source file since renamed or deleted was compiled to, as `tsc` never
// does: a package that still imports it would go on passing its type check. `compile` runs it.
import fs from 'node:fs'
import path from 'node:path'

const src = path.resolve(import.meta.dirname, '../src')
const dist = path.resolve(import.meta.dirname, '../dist')

for (const file of fs.readdirSync(dist, { recursive: true, encoding: 'utf8' })) {
	const source = file.replace(/\.(d\.ts|js|js\.map)$/, '.ts')
	if (source === file || fs.existsSync(path.join(src, source))) continue
	// `force`, as a second compile running beside this one may have removed it already.
	fs.rmSync(path.join(dist, file), { force: true })
}
