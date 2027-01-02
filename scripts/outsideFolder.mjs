// A site put together outside the repo, installing the packed archives (`pnpm sitefreq:pack`) as
// a site installs a release: what the outside-site check (outside-site.mjs) and the starter's check
// (starter/build.mjs --archives) share (CONTRIBUTING.md, "The outside-site check").
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

/** Makes `folder` empty, refusing one within a pnpm workspace, which pnpm would install it as part
 * of, and one holding anything but an earlier copy (`isEarlierCopy`), so a mistyped folder is never
 * deleted. Emptied first, as pnpm doesn't recheck a `file:` archive it has already installed. The
 * workspace is looked for above it: a copy's own pnpm-workspace.yaml holds its settings. */
export function freshOutsideFolder(folder, isEarlierCopy) {
	for (let above = dirname(resolve(folder)); above !== dirname(above); above = dirname(above))
		if (existsSync(join(above, 'pnpm-workspace.yaml')))
			throw new Error(
				`${folder} is within the pnpm workspace ${above}; the copy must be outside it`,
			)
	if (existsSync(folder)) {
		if (!isEarlierCopy(folder) && readdirSync(folder).length > 0)
			throw new Error(
				`${folder} holds something other than an earlier copy: give a new folder`,
			)
		rmSync(folder, { recursive: true })
	}
	mkdirSync(folder, { recursive: true })
}

/** Copies the packed archives into the site's `archives/` and points it at them: each `@sitefreq/`
 * package its package.json (`site`, changed in place) lists, and pnpm's overrides, as pack writes
 * exact versions between our packages, so those come from the archives too and not from what npm
 * may already hold under the same version. The overrides go in its pnpm-workspace.yaml, the one
 * place pnpm 10 and later all read them. Returns how many archives there are. */
export function useArchives(folder, site) {
	mkdirSync(join(folder, 'archives'), { recursive: true })
	// Each archive by its package's name, read from the archive's file name as pnpm writes it
	// (@sitefreq/client 0.1.0 → sitefreq-client-0.1.0.tgz).
	const archives = new Map()
	for (const file of readdirSync(join(root, 'packed')).filter((f) => f.endsWith('.tgz'))) {
		const name = /^sitefreq-(.+)-\d+\.\d+\.\d+.*\.tgz$/.exec(file)?.[1]
		if (!name) throw new Error(`Not a packed archive: packed/${file}`)
		cpSync(join(root, 'packed', file), join(folder, 'archives', file))
		archives.set(`@sitefreq/${name}`, `file:./archives/${file}`)
	}
	for (const deps of [site.dependencies, site.devDependencies])
		for (const name of Object.keys(deps).filter((n) => n.startsWith('@sitefreq/'))) {
			if (!archives.has(name)) throw new Error(`No packed archive for ${name}`)
			deps[name] = archives.get(name)
		}
	const overrides = [...archives].map(([name, archive]) => `  '${name}': ${archive}`)
	appendFileSync(join(folder, 'pnpm-workspace.yaml'), `\noverrides:\n${overrides.join('\n')}\n`)
	return archives.size
}
