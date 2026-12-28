// From the package: node --test 'test/*.test.mjs'. The spec package's fingerprint: what the
// release writes into it is left out, and what a pack ships is in it.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { specPackageFiles, specPackageHash } from '../scripts/specPackage.ts'

const SPEC_PACKAGE = fileURLToPath(new URL('../../design-system/', import.meta.url))

test('the fingerprint leaves out the version the release writes, and takes in any other change', () => {
	const folder = mkdtempSync(path.join(tmpdir(), 'spec-package-'))
	const files = ['LICENSE', 'README.md', 'package.json', 'tokens.ts', 'version.ts']
	const write = ({ version = '1.0.0', tokens = "export const TOKENS = ['--sf-a']\n" } = {}) => {
		writeFileSync(path.join(folder, 'LICENSE'), 'MIT\n')
		writeFileSync(path.join(folder, 'README.md'), '# The spec\n')
		writeFileSync(
			path.join(folder, 'package.json'),
			JSON.stringify({ name: 'spec', version, type: 'module' }, null, '\t'),
		)
		writeFileSync(path.join(folder, 'tokens.ts'), tokens)
		writeFileSync(path.join(folder, 'version.ts'), `export const SPEC_VERSION = '${version}'\n`)
		return specPackageHash(folder, files)
	}
	const first = write()
	assert.equal(write({ version: '2.0.0' }), first)
	assert.notEqual(write({ tokens: "export const TOKENS = ['--sf-a', '--sf-b']\n" }), first)
})

test("the fingerprint reads each file a pack ships: every export, and npm's own", () => {
	const files = specPackageFiles(SPEC_PACKAGE)
	const { exports } = JSON.parse(readFileSync(path.join(SPEC_PACKAGE, 'package.json'), 'utf8'))
	for (const source of Object.values(exports))
		assert.ok(files.includes(path.normalize(source)), `${source} isn't read`)
	for (const file of ['README.md', 'LICENSE', 'package.json']) assert.ok(files.includes(file))
	assert.ok(!files.some((file) => file.startsWith('test/') || file.startsWith('dist/')))
})

test('the fingerprint takes in a change to the settings the build extends', () => {
	const root = mkdtempSync(path.join(tmpdir(), 'spec-package-'))
	const folder = path.join(root, 'spec')
	mkdirSync(folder)
	writeFileSync(path.join(root, 'shared.json'), '{ "compilerOptions": { "strict": true } }')
	writeFileSync(path.join(folder, 'tsconfig.json'), '{ "extends": "../shared.json" }')
	writeFileSync(
		path.join(folder, 'tsconfig.build.json'),
		'{ "extends": "./tsconfig.json", "files": ["tokens.ts"] }',
	)
	for (const file of ['tokens.ts', 'README.md', 'LICENSE'])
		writeFileSync(path.join(folder, file), '')
	writeFileSync(
		path.join(folder, 'package.json'),
		JSON.stringify({ name: 'spec', files: ['dist'] }),
	)
	const files = specPackageFiles(folder)
	assert.ok(files.includes(path.join('..', 'shared.json')))
	const first = specPackageHash(folder, files)
	writeFileSync(
		path.join(root, 'shared.json'),
		'{ "compilerOptions": { "removeComments": true } }',
	)
	assert.notEqual(specPackageHash(folder, files), first)
})

test('a package that ships more than its build is refused, until the fingerprint reads it', () => {
	const folder = mkdtempSync(path.join(tmpdir(), 'spec-package-'))
	writeFileSync(
		path.join(folder, 'package.json'),
		JSON.stringify({ name: 'spec', version: '1.0.0', files: ['dist', 'data'] }),
	)
	assert.throws(() => specPackageFiles(folder), /ships more than dist/)
})
