// `pnpm sitefreq:release <major|minor|patch> [--rc] [--commit] [--grammar adds|takes-away]
// [--value-types adds|takes-away] [--format adds|takes-away] [--spec takes-away|adds|neither]`: makes a release of Sitefreq (T-206), from the built API, or with `--rc` a pre-release (T-299), of the kind of change given; `pnpm release` runs it in the landing lane, by scripts/landRelease.mjs, which works out the kind (T-339). It
// works out the next versions from the last release's record (last-release.json), what themes can
// use now and the spec package's fingerprint (specPackage.ts), by nextRelease's rules (the word
// given is the kind of change: on 0.x it raises one number less), and Root's
// and Dark's, by nextPlatformThemes's (T-224). When the spec package changed, it shows what
// changed since the last release and asks how much (--spec). Then it writes the record, the platform's
// version (src/version.ts), the spec's (design-system/version.ts), the version in each platform
// package's package.json (the root's and every `@sitefreq/` one's but the design system's, which
// states the spec's), Root's and Dark's files and, when the theme file's format takes something
// away, the version today's format begins at (src/domain/themeFileFormats.ts), and when the last
// change for themes rises, test-site's own themes' `engines`. test/releaseRecord.test.mjs checks the versions
// against the record between releases. With `--commit` it commits exactly those files, as the landing lane's step
// (land.config.json): with --no-verify, as GitHub runs the commit hooks' checks on it anyway and
// under the lane's lock they'd only lengthen every turn.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import semver from 'semver'
import { z } from 'zod'
import { platformThemeFiles } from '../dist/domain/platformThemes.js'
import {
	describeChanges,
	nextPlatformThemes,
	nextRelease,
	releaseRecord,
	themesCanUse,
} from '../dist/domain/releaseRecord.js'
import { specPackageFiles, specPackageHash } from './specPackage.ts'

const api = path.resolve(import.meta.dirname, '..')
const RECORD = path.join(api, 'last-release.json')
const THEMES = path.join(api, 'themes')
const PLATFORM_VERSION_FILE = path.join(api, 'src/version.ts')
const FORMATS_FILE = path.join(api, 'src/domain/themeFileFormats.ts')
const DESIGN_SYSTEM = '@sitefreq/design-system'

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		grammar: { type: 'string' },
		'value-types': { type: 'string' },
		format: { type: 'string' },
		spec: { type: 'string' },
		rc: { type: 'boolean', default: false },
		commit: { type: 'boolean', default: false },
	},
})
const [bump] = positionals
const { grammar, 'value-types': valueTypes, format, spec, rc, commit } = values
if (
	(bump !== 'major' && bump !== 'minor' && bump !== 'patch')
	|| positionals.length !== 1
	|| (grammar !== undefined && grammar !== 'adds' && grammar !== 'takes-away')
	|| (valueTypes !== undefined && valueTypes !== 'adds' && valueTypes !== 'takes-away')
	|| (format !== undefined && format !== 'adds' && format !== 'takes-away')
	|| (spec !== undefined && spec !== 'adds' && spec !== 'takes-away' && spec !== 'neither')
) {
	console.error(
		'Usage: pnpm sitefreq:release <major|minor|patch> [--rc] [--commit] [--grammar adds|takes-away] [--value-types adds|takes-away] [--format adds|takes-away] [--spec takes-away|adds|neither]',
	)
	process.exit(1)
}

// The workspace's packages, as pnpm lists them.
const workspacePackages = z.array(z.object({ name: z.string(), path: z.string() }))
const packages = workspacePackages.parse(
	JSON.parse(
		execFileSync('pnpm', ['ls', '--recursive', '--depth', '-1', '--json'], {
			cwd: api,
			encoding: 'utf8',
		}),
	),
)
const designSystem = packages.find(({ name }) => name === DESIGN_SYSTEM)
if (!designSystem) throw new Error(`The workspace has no ${DESIGN_SYSTEM}`)

const last = releaseRecord.parse(JSON.parse(fs.readFileSync(RECORD, 'utf8')))
const specPackage = specPackageHash(designSystem.path, specPackageFiles(designSystem.path))
if (specPackage !== last.specPackageHash && spec === undefined) {
	// What changed in the spec package since the last release, committed or not, for the maintainer
	// to read: since the last commit that changed the record's platform version, which only a
	// release does (a change that only adds to the record's lists isn't one).
	const git = (...args: string[]) =>
		execFileSync('git', args, { cwd: designSystem.path, encoding: 'utf8' })
	const released = git('log', '-1', '--format=%H', '-G', '^\t"platform": ', '--', RECORD).trim()
	console.log(git('diff', released, '--', '.'))
	const added = git('ls-files', '--others', '--exclude-standard', '.').trim()
	if (added) console.log(`New files:\n${added}`)
}
const next = nextRelease(last, await themesCanUse(), {
	bump,
	...(grammar === undefined ? {} : { grammar }),
	...(valueTypes === undefined ? {} : { valueTypes }),
	...(format === undefined ? {} : { format }),
	specPackageHash: specPackage,
	...(spec === undefined ? {} : { spec }),
	rc,
})
if ('refused' in next) {
	console.error(`No release:\n${next.refused.map((line) => `- ${line}`).join('\n')}`)
	process.exit(1)
}
const { changes } = next
const files = platformThemeFiles()
const themes = await nextPlatformThemes(
	last,
	next.record,
	files.map(({ file }) => file),
)
const record = { ...next.record, platformThemes: themes.platformThemes }
for (const line of [...describeChanges(changes), ...themes.changed]) console.log(line)

// ─── Writes ──────────────────────────────────────────────────────────────

// A version file's text with each constant named given its new value, on its own line, and the rest
// of the file as it is. A constant not there once is a fault in the file, which stops the release
// before anything is written.
function withConstants(file: string, values: Record<string, string>): string {
	let text = fs.readFileSync(file, 'utf8')
	for (const [name, value] of Object.entries(values)) {
		const line = new RegExp(`^export const ${name} = '[^'\\n]*'$`, 'gm')
		const found = text.match(line)?.length ?? 0
		if (found !== 1) throw new Error(`${file} has ${found} lines setting ${name}, not one`)
		text = text.replace(line, `export const ${name} = '${value}'`)
	}
	return text
}

// A package's manifest, of which only the version is changed. A record keeps the keys in the file's
// order, where an object schema would put the version first.
const manifestOf = z
	.record(z.string(), z.unknown())
	.refine(({ version }) => typeof version === 'string', 'A package.json states its version')

const SPEC_VERSION_FILE = path.join(designSystem.path, 'version.ts')
const platformVersion = withConstants(PLATFORM_VERSION_FILE, {
	PLATFORM_VERSION: record.platform,
	LAST_CHANGE_FOR_THEMES: record.lastChangeForThemes,
})
const specVersion = withConstants(SPEC_VERSION_FILE, { SPEC_VERSION: record.spec })
const formats =
	next.formatBegins === undefined
		? undefined
		: withConstants(FORMATS_FILE, { TODAYS_FORMAT_SINCE: next.formatBegins })

// Each theme file with only the keys the release works out changed, the rest in its own order.
const themeFiles = files.map(({ name }, at) => {
	const file = path.join(THEMES, name)
	const made = themes.files[at]
	if (!made) throw new Error(`No release worked out for ${name}`)
	const raw = z.record(z.string(), z.unknown()).parse(JSON.parse(fs.readFileSync(file, 'utf8')))
	const { engines, version, parent } = made
	return { file, theme: { ...raw, engines, version, ...(parent ? { parent } : {}) } }
})

const root = path.dirname(api)

// The repo's own site's themes (test-site/themes/), which its checks build on the platform's: when
// the last change for themes rises, each states it in `engines`, a patch of its version, as a site's
// maintainer does by hand (docs/sites.md, "Updating Sitefreq"). Stamped before, the release's
// version would refuse them, and stamped after, the release's checks would.
const SITE_THEMES = path.join(root, 'test-site/themes')
const siteThemes =
	record.lastChangeForThemes === last.lastChangeForThemes
		? []
		: fs
				.readdirSync(SITE_THEMES)
				.filter((name) => name.endsWith('.json'))
				.map((name) => {
					const file = path.join(SITE_THEMES, name)
					const raw = z
						.record(z.string(), z.unknown())
						.parse(JSON.parse(fs.readFileSync(file, 'utf8')))
					const version = semver.inc(z.string().parse(raw['version']), 'patch')
					if (!version) throw new Error(`${name}'s version can't be read`)
					return {
						file,
						theme: {
							...raw,
							engines: { sitefreq: `>=${record.lastChangeForThemes}` },
							version,
						},
					}
				})
const manifests = packages
	.filter(({ name, path: folder }) => folder === root || name.startsWith('@sitefreq/'))
	.map(({ name, path: folder }) => {
		const file = path.join(folder, 'package.json')
		const raw = manifestOf.parse(JSON.parse(fs.readFileSync(file, 'utf8')))
		const version = name === DESIGN_SYSTEM ? record.spec : record.platform
		return { file, manifest: { ...raw, version } }
	})

fs.writeFileSync(RECORD, `${JSON.stringify(record, null, '\t')}\n`)
fs.writeFileSync(PLATFORM_VERSION_FILE, platformVersion)
fs.writeFileSync(SPEC_VERSION_FILE, specVersion)
if (formats !== undefined) fs.writeFileSync(FORMATS_FILE, formats)
for (const { file, manifest } of manifests)
	fs.writeFileSync(file, `${JSON.stringify(manifest, null, '\t')}\n`)
for (const { file, theme } of [...themeFiles, ...siteThemes])
	fs.writeFileSync(file, `${JSON.stringify(theme, null, '\t')}\n`)
console.log(
	`Released: Sitefreq ${record.platform}, the spec ${record.spec}; themes last changed in ${record.lastChangeForThemes}.`,
)
if (record.lastChangeForThemes !== last.lastChangeForThemes)
	console.log(
		`The last change for themes rose to ${record.lastChangeForThemes}: a site's own themes must state it in \`engines\` before the site can take this release (Somefreq's own theme too), so its update waits for that, by hand.`,
	)
if (commit) {
	const written = [
		RECORD,
		PLATFORM_VERSION_FILE,
		SPEC_VERSION_FILE,
		...(formats === undefined ? [] : [FORMATS_FILE]),
		...manifests.map(({ file }) => file),
		...themeFiles.map(({ file }) => file),
		...siteThemes.map(({ file }) => file),
	]
	execFileSync('git', ['add', '--', ...written], { cwd: api, stdio: 'inherit' })
	const kind = rc ? 'pre-release' : 'release'
	execFileSync(
		'git',
		['commit', '--no-verify', '--quiet', '-m', `chore: ${kind} Sitefreq ${record.platform}`],
		{
			cwd: api,
			stdio: 'inherit',
		},
	)
}
