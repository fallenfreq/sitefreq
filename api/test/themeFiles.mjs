// Root's and Dark's files, and every value a theme file sets, for the tests that go through them;
// and a file's release stored without an install's checks, for themes made to have findings.
import { readFileSync } from 'node:fs'
import {
	themeClearableValue,
	themeFile,
	themeTokenValue,
	themeValue,
} from '../dist/domain/themeFile.js'
import { themeRowsOf } from '../dist/domain/themeRows.js'
import { readInstallState, storeThemeRelease } from '../dist/domain/themeStore.js'
import { LAST_CHANGE_FOR_THEMES } from '../dist/version.js'

const THEMES = new URL('../themes/', import.meta.url)
const read = (name) => themeFile.parse(JSON.parse(readFileSync(new URL(name, THEMES), 'utf8')))
export const root = read('root.json')
export const dark = read('dark.json')
// The Sitefreq versions a theme made on this release's rules works on, as one published now says.
export const engines = { sitefreq: `>=${LAST_CHANGE_FOR_THEMES}` }

// Each value a theme file sets: where it is, the schema it reads back through, and the property it
// sets when it sets one.
export function* settingValues(file) {
	for (const [name, { value }] of Object.entries(file.tokens ?? {}))
		yield { at: `token ${name}`, value, schema: themeTokenValue }
	for (const [name, part] of Object.entries(file.parts ?? {}))
		for (const kind of ['default', 'formula'])
			if (part[kind] !== undefined)
				yield { at: `part ${name}'s ${kind}`, value: part[kind], schema: themeValue }
	for (const [name, { value }] of Object.entries(file.parentParts ?? {}))
		yield { at: `parent part ${name}`, value, schema: themeValue }
	for (const [name, { value }] of Object.entries(file.madeProperties ?? {}))
		yield { at: `made ${name}`, value, schema: themeValue, property: name }
	for (const [index, rule] of (file.rules ?? []).entries())
		for (const [kind, schema] of [
			['parts', themeClearableValue],
			['parentParts', themeClearableValue],
			['specParts', themeClearableValue],
			['properties', themeValue],
		])
			for (const [name, { value }] of Object.entries(rule[kind] ?? {}))
				yield {
					at: `rule ${index}'s ${kind} ${name}`,
					value,
					schema,
					...(kind === 'properties' ? { property: name } : {}),
				}
}

// Stores a theme file's release by the one way a release is written, and returns its id.
export async function storeFile(db, file) {
	const made = themeRowsOf(file)
	if (!made.rows) throw new Error(JSON.stringify(made.findings))
	const { version } = await readInstallState(db, file.id)
	await storeThemeRelease(db, { rows: made.rows, madeFromVersion: version, savedFrom: null })
	return made.rows.releaseRows[0].id
}
