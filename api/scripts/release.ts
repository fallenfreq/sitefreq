// `pnpm sitefreq:release <major|minor|patch> [--grammar adds|takes-away] [--format adds|takes-away]`:
// makes a release of Sitefreq (T-206), from the built API. It works out the next versions from the
// last release's record (last-release.json) and what themes can use now, by nextRelease's rules,
// and Root's and Dark's, by nextPlatformThemes's (T-224). Then it writes the record, the platform's
// version (src/version.ts), the spec's (design-system/version.ts), the version in each platform
// package's package.json (the root's and every `@sitefreq/` one's but the design system's, which
// states the spec's), and Root's and Dark's files. test/releaseRecord.test.mjs checks all of them
// against this release.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { z } from 'zod'
import { platformThemeFiles } from '../dist/domain/platformThemes.js'
import {
	describeChanges,
	nextPlatformThemes,
	nextRelease,
	releaseRecord,
	themesCanUse,
} from '../dist/domain/releaseRecord.js'
import { todaysFormatSince } from '../dist/domain/themeFileFormats.js'

const api = path.resolve(import.meta.dirname, '..')
const RECORD = path.join(api, 'last-release.json')
const THEMES = path.join(api, 'themes')
const PLATFORM_VERSION_FILE = path.join(api, 'src/version.ts')
const DESIGN_SYSTEM = '@sitefreq/design-system'

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { grammar: { type: 'string' }, format: { type: 'string' } },
})
const [bump] = positionals
const { grammar, format } = values
if (
	(bump !== 'major' && bump !== 'minor' && bump !== 'patch')
	|| positionals.length !== 1
	|| (grammar !== undefined && grammar !== 'adds' && grammar !== 'takes-away')
	|| (format !== undefined && format !== 'adds' && format !== 'takes-away')
) {
	console.error(
		'Usage: pnpm sitefreq:release <major|minor|patch> [--grammar adds|takes-away] [--format adds|takes-away]',
	)
	process.exit(1)
}

const last = releaseRecord.parse(JSON.parse(fs.readFileSync(RECORD, 'utf8')))
const next = nextRelease(last, await themesCanUse(), {
	bump,
	...(grammar === undefined ? {} : { grammar }),
	...(format === undefined ? {} : { format }),
	formatSince: todaysFormatSince(),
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

// The workspace's packages, as pnpm lists them, and a package's manifest, of which only the version
// is changed. A record keeps the keys in the file's order, where an object schema would put the
// version first.
const workspacePackages = z.array(z.object({ name: z.string(), path: z.string() }))
const manifestOf = z
	.record(z.string(), z.unknown())
	.refine(({ version }) => typeof version === 'string', 'A package.json states its version')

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

const SPEC_VERSION_FILE = path.join(designSystem.path, 'version.ts')
const platformVersion = withConstants(PLATFORM_VERSION_FILE, {
	PLATFORM_VERSION: record.platform,
	LAST_CHANGE_FOR_THEMES: record.lastChangeForThemes,
})
const specVersion = withConstants(SPEC_VERSION_FILE, { SPEC_VERSION: record.spec })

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
for (const { file, manifest } of manifests)
	fs.writeFileSync(file, `${JSON.stringify(manifest, null, '\t')}\n`)
for (const { file, theme } of themeFiles)
	fs.writeFileSync(file, `${JSON.stringify(theme, null, '\t')}\n`)
console.log(
	`Released: Sitefreq ${record.platform}, the spec ${record.spec}; themes last changed in ${record.lastChangeForThemes}.`,
)
