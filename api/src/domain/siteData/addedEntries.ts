// The entries an admin adds to the site's saved data (T-316): a name, a type and a value of their own. The
// type is a JSON Schema, draft 7, which the value is checked by as it's written on the Data page and as
// it's saved.
import { type OutputUnit, type Schema, Validator } from '@cfworker/json-schema'
import { z } from 'zod'
import type { EntryRefusal } from './entries.js'
import { jsonSchemaDraft7 } from './jsonSchemaDraft7.js'

/** The most bytes all entries' values may have together: they're sent with every page, as a page frame's
 * content is, and so have its limit. */
export const MAX_DATA_BYTES = 100_000

/** An added entry's name, as pages write it: `{{company.phone}}`. Without a capital, which each of the
 * platform's has, so one an update brings never meets it. */
export const addedEntryId = z
	.string()
	.max(64, 'The name can be at most 64 characters.')
	.regex(
		/^[a-z][a-z0-9_]*$/,
		'The name takes small letters, numbers and _, and starts with a letter, such as opening_hours.',
	)

/** What a new entry's type is until it's changed: text. */
export const STARTING_ENTRY_TYPE = { type: 'string' }

const isSchema = (type: unknown): type is Schema =>
	typeof type === 'object' && type !== null && !Array.isArray(type)

/** Whether a type takes text and nothing else, so its value is written in a text box. */
export const isTextType = (type: unknown): boolean => isSchema(type) && type['type'] === 'string'

// The keys that lead to a place, from the checker's own: a JSON Pointer in an address (`#/0/role`).
function pathTo(location: string, value: unknown): PropertyKey[] {
	let at = value
	return location
		.split('/')
		.slice(1)
		.map((part) => {
			const key = decodeURIComponent(part).replaceAll('~1', '/').replaceAll('~0', '~')
			const step = Array.isArray(at) ? Number(key) : key
			at = typeof at === 'object' && at !== null ? Reflect.get(at, step) : undefined
			return step
		})
}

// `company.staff`, `item 2.role`: a list's items counted from 1.
const placeOf = (path: readonly PropertyKey[]) =>
	path.map((step) => (typeof step === 'number' ? `item ${step + 1}` : String(step))).join('.')

// What's wrong and where. The checker also says each thing holding a wrong one is wrong, and that a
// `$ref` led to it: only the innermost is told.
function refusalsOf(errors: readonly OutputUnit[], value: unknown, whole: string): EntryRefusal[] {
	const innermost = errors.filter(
		({ instanceLocation: place, keyword }) =>
			keyword !== '$ref'
			&& !errors.some((other) => other.instanceLocation.startsWith(`${place}/`)),
	)
	return innermost.map(({ instanceLocation, keyword, error }) => {
		const path = pathTo(instanceLocation, value)
		const isName = keyword === 'false'
		const what = isName ? "Its type doesn't have this name." : error
		return { path, isName, message: `${placeOf(path) || whole}: ${what}` }
	})
}

const refusal = (message: string): EntryRefusal[] => [{ path: [], isName: false, message }]

function checked(schema: Schema, value: unknown, whole: string): EntryRefusal[] {
	try {
		return refusalsOf(new Validator(schema, '7', false).validate(value).errors, value, whole)
	} catch (error) {
		// A `$ref` to nowhere, which the checker finds only as it gets to it. The first line says which.
		const [why] = (error instanceof Error ? error.message : String(error)).split('\n')
		return refusal(`The type can't be used: ${why}`)
	}
}

/** What's wrong with a type: none when it's a JSON Schema. */
export const typeRefusals = (type: unknown): EntryRefusal[] =>
	isSchema(type)
		? checked(jsonSchemaDraft7, type, 'The type')
		: refusal("The type isn't a JSON Schema: it starts with { and ends with }.")

/** What's wrong with a value by its entry's type, or with the type. */
export function valueRefusals(type: unknown, value: unknown): EntryRefusal[] {
	const wrong = typeRefusals(type)
	return wrong.length || !isSchema(type) ? wrong : checked(type, value, 'The value')
}
