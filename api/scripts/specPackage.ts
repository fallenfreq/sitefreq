// A fingerprint of the spec package (T-295): what a pack of it ships, read from its sources, so a
// release notices a change the record's lists can't see (a meaning reworded, a list's comment, a
// new export). The package ships its build (`files`: dist/), so the files are the ones its build
// compiles, as TypeScript reads its settings, those settings, and the ones npm always ships
// (README.md, LICENSE, package.json). The release writes the spec's version into package.json and
// version.ts, so both are read without it. Not dist/ or the tarball: pnpm writes the platform's
// version into them.
import canonicalize from 'canonicalize'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { z } from 'zod'

const SPEC_VERSION_LINE = /^export const SPEC_VERSION = '[^'\n]*'$/m

const shipsItsBuild = z.object({ files: z.tuple([z.literal('dist')]) })

/** The files a pack ships, by their sources, relative to the package and in code-unit order. */
export function specPackageFiles(folder: string): string[] {
	// A package that ships more than its build needs those files read too: refused until they are.
	const manifest = fs.readFileSync(path.join(folder, 'package.json'), 'utf8')
	if (!shipsItsBuild.safeParse(JSON.parse(manifest)).success)
		throw new Error(
			`${folder}'s package ships more than dist/: read the rest in specPackage.ts`,
		)
	const settings = ts.getParsedCommandLineOfConfigFile(
		path.join(folder, 'tsconfig.build.json'),
		undefined,
		{
			...ts.sys,
			onUnRecoverableConfigFileDiagnostic: ({ messageText }) => {
				throw new Error(ts.flattenDiagnosticMessageText(messageText, '\n'))
			},
		},
	)
	if (!settings) throw new Error(`${folder} has no tsconfig.build.json`)
	const compiled = settings.fileNames.map((file) => path.relative(folder, file))
	const settingsFiles = ['tsconfig.json', 'tsconfig.build.json']
	return [...compiled, ...settingsFiles, 'README.md', 'LICENSE', 'package.json'].toSorted()
}

/** A file's text as the fingerprint reads it: with the spec's version left out. */
function asRead(file: string, text: string): string {
	if (file === 'package.json') {
		const manifest = z.record(z.string(), z.unknown()).parse(JSON.parse(text))
		const canonical = canonicalize(
			Object.fromEntries(Object.entries(manifest).filter(([key]) => key !== 'version')),
		)
		if (canonical === undefined) throw new Error('package.json is always JSON')
		return canonical
	}
	if (file === 'version.ts') {
		if (!SPEC_VERSION_LINE.test(text)) throw new Error('version.ts has no SPEC_VERSION line')
		return text.replace(SPEC_VERSION_LINE, "export const SPEC_VERSION = ''")
	}
	return text
}

/** The fingerprint, in hex, of these files of the package: each one's path and text. */
export function specPackageHash(folder: string, files: readonly string[]): string {
	const hash = createHash('sha256')
	for (const file of files) {
		const text = asRead(file, fs.readFileSync(path.join(folder, file), 'utf8'))
		hash.update(`${file}\0${text.length}\0${text}`)
	}
	return hash.digest('hex')
}
