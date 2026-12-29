// highlight.js's base16 schemes as data. Most of its stylesheets for them are the same rules with
// other colours: those rules once, each colour by its base16 name, and each scheme's colours. A
// scheme with rules of its own isn't offered.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

// The base16 name of each colour, in the order the rules give them (highlight.js's
// tools/build and base16's styling guide): code's own text and background, then its kinds of word.
const NAMES = [
	'05',
	'00',
	'02',
	'05',
	'03',
	'04',
	'05',
	'08',
	'09',
	'0A',
	'0A',
	'0B',
	'0C',
	'0D',
	'0E',
	'0E',
	'0F',
]
const COLOUR = /#[0-9a-f]{3,8}\b/gi

const inFull = (colour: string) =>
	(colour.length === 4 ? colour.replace(/[0-9a-f]/gi, '$&$&') : colour).toLowerCase()

/** The file codeSchemes.ts, as the installed highlight.js has it. */
export function codeSchemesFile(): string {
	const require = createRequire(import.meta.url)
	const folder = path.join(
		path.dirname(require.resolve('highlight.js/package.json')),
		'styles/base16',
	)
	const files = fs
		.readdirSync(folder)
		.filter((name) => name.endsWith('.min.css'))
		.sort()
		.map((file) => {
			const css = fs
				.readFileSync(path.join(folder, file), 'utf8')
				.replace(/\/\*[\s\S]*?\*\//g, '')
			return {
				name: file.replace('.min.css', ''),
				colours: (css.match(COLOUR) ?? []).map(inFull),
				rules: css.replace(COLOUR, '#').trim(),
			}
		})
	const [[shared] = []] = [...Map.groupBy(files, ({ rules }) => rules)].sort(
		([, a], [, b]) => b.length - a.length,
	)
	if (shared === undefined) throw new Error('highlight.js has no base16 schemes')
	const names = [...new Set(NAMES)].sort()
	const schemes = files
		.filter(({ rules }) => rules === shared)
		.map(({ name, colours }) => {
			if (colours.length !== NAMES.length)
				throw new Error(`${name} has other colours than named`)
			const byName = new Map<string, string>()
			for (const [at, colour] of colours.entries()) {
				const base = NAMES[at] ?? ''
				if ((byName.get(base) ?? colour) !== colour)
					throw new Error(`${name} has two colours for base${base}`)
				byName.set(base, colour)
			}
			return [name, names.map((base) => byName.get(base)?.slice(1)).join(' ')] as const
		})
	let at = 0
	const rules = shared
		// Room in and around the code is the theme's.
		.replace(/^pre code\.hljs\{[^}]*\}code\.hljs\{[^}]*\}/, '')
		.replace(/#/g, () => `var(--code-base${NAMES[at++] ?? ''})`)
		.replace(/\}/g, '}\n')
		.trim()
	if (/code\.hljs\{/.test(rules)) throw new Error("highlight.js's rules start otherwise")
	return `// Written by \`pnpm --filter @sitefreq/api code:schemes\`, from highlight.js: don't edit it.

/** The colours each scheme gives, by their base16 names. */
export const CODE_COLOUR_NAMES = ${JSON.stringify(names)} as const

/** highlight.js's rules for its base16 schemes, reading each colour by its name. */
export const CODE_RULES = \`${rules}\`

/** Each scheme's colours, in the names' order. */
export const CODE_SCHEMES = ${JSON.stringify(Object.fromEntries(schemes), null, '\t')} as const
`
}
