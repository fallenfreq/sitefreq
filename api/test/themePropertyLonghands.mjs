// The longhands' file (`pnpm properties:longhands`, scripts/themePropertyLonghands.mjs): the
// longhands each property a theme may set sets, and the logical property groups they're in, from
// W3C's data of the specs (@webref/css), too big to load in the admin. A property made from parts
// or set plainly, never both, is checked per longhand, a side's logical and physical names as one
// (T-185's Parts). The test checks the committed file holds what this makes.
import { THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import webref from '@webref/css/css.json' with { type: 'json' }
import { format, resolveConfig } from 'prettier'

export const LONGHANDS_FILE = new URL('../src/domain/themePropertyLonghands.ts', import.meta.url)

const byName = new Map(webref.properties.map((property) => [property.name, property]))

// webref names a property's group but not whether it's logical; a logical name says an axis or an
// end, where a physical one says a side or a dimension. The test checks it against each group.
const LOGICAL_WORD = /(^|-)(block|inline|start|end)(-|$)/
export const isLogical = (name) => LOGICAL_WORD.test(name)

/** The properties a theme may set that webref doesn't list. */
export const notInWebref = () =>
	THEME_PROPERTIES.flatMap(({ name }) => (byName.has(name) ? [] : [name]))

// The longhands a property sets: a legacy name's, as the property it names; a shorthand's, those it
// names and those it resets, each down to a longhand; else itself.
function longhandsOf(name) {
	const data = byName.get(name)
	if (data?.legacyAliasOf) return longhandsOf(data.legacyAliasOf)
	const parts = [...(data?.longhands ?? []), ...(data?.resetLonghands ?? [])]
	return parts.length ? [...new Set(parts.flatMap(longhandsOf))] : [name]
}

/** Each property a theme may set and its longhands; each group a longhand is in, whole, split. */
export function makeLonghands() {
	const missing = notInWebref()
	if (missing.length) throw new Error(`Not in webref: ${missing.join(', ')}`)
	const longhands = Object.fromEntries(
		THEME_PROPERTIES.map(({ name }) => [name, longhandsOf(name)]),
	)
	const groupNames = new Set(
		Object.values(longhands)
			.flat()
			.flatMap((name) => byName.get(name)?.logicalPropertyGroup ?? []),
	)
	const groups = Object.fromEntries(
		[...groupNames].sort().map((group) => {
			const members = webref.properties
				.filter((property) => property.logicalPropertyGroup === group)
				.map((property) => property.name)
				.sort()
			return [
				group,
				{
					logical: members.filter(isLogical),
					physical: members.filter((name) => !isLogical(name)),
				},
			]
		}),
	)
	return { longhands, groups }
}

/** The file's text, formatted as the repo formats it. */
export async function makeFile() {
	const { longhands, groups } = makeLonghands()
	const text = `// Made by \`pnpm properties:longhands\` (api/scripts/themePropertyLonghands.mjs) from W3C's
// data of the specs: don't edit it.
import type { ThemePropertyName } from '@sitefreq/design-system/themeProperties'

// The longhands each property a theme may set sets: a shorthand's, a legacy name's as the property
// it names, else itself.
export const THEME_PROPERTY_LONGHANDS = ${JSON.stringify(longhands)} as const satisfies Record<ThemePropertyName, readonly string[]>

// Each logical property group a longhand above is in, whole: which physical property a logical one
// means depends on the direction text runs.
export const LOGICAL_PROPERTY_GROUPS = ${JSON.stringify(groups)} as const satisfies Record<string, { logical: readonly string[]; physical: readonly string[] }>
`
	const path = LONGHANDS_FILE.pathname
	return format(text, { ...(await resolveConfig(path)), filepath: path })
}
