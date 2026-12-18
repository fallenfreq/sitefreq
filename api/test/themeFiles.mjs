// Root's and Dark's files, and every value a theme file sets, for the tests that go through them.
import { readFileSync } from 'node:fs'
import {
	themeClearableValue,
	themeFile,
	themeTokenValue,
	themeValue,
} from '../dist/domain/themeFile.js'

const THEMES = new URL('../themes/', import.meta.url)
const read = (name) => themeFile.parse(JSON.parse(readFileSync(new URL(name, THEMES), 'utf8')))
export const root = read('root.json')
export const dark = read('dark.json')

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
