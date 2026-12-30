// What a piece of data has to be, as JSON Schema (draft 7), and what's wrong with a value by it. Only the
// parts of JSON Schema that a TypeScript type of plain data comes to, which is what makes one
// (client/build/componentSettings/dataSchema.ts). A property it doesn't name is accepted, as TypeScript
// accepts one.

type Fixed = string | number | boolean | null

interface TextSchema {
	type: 'string'
	pattern?: string
	minLength?: number
	/** What it takes, in words, said when it doesn't. */
	description?: string
}
interface NumberSchema {
	type: 'number'
	/** What it has to be more than. */
	exclusiveMinimum?: number
}
interface ListSchema {
	type: 'array'
	items: DataSchema
	minItems?: number
}
interface GroupSchema {
	type: 'object'
	properties: Readonly<Record<string, DataSchema | false>>
	required: readonly string[]
	/** What each property it doesn't name takes (`Record<string, …>`). */
	additionalProperties?: DataSchema
}
export type DataSchema =
	| { enum: readonly Fixed[] }
	| { anyOf: readonly DataSchema[] }
	/** One of `definitions`, for a type that holds itself. */
	| { $ref: string }
	| { type: 'boolean' }
	| NumberSchema
	| TextSchema
	| ListSchema
	| GroupSchema

/** A whole schema: `definitions` holds each part a `$ref` names. */
export type WholeSchema = DataSchema & { definitions?: Readonly<Record<string, DataSchema>> }

/** Where a definition is, as a `$ref` says it. */
export const definitionRef = (name: string) => `#/definitions/${name}`

/** One thing wrong with a value: where, by the keys that lead there, and what. */
export interface Fault {
	path: readonly (string | number)[]
	/** Said after the place: `has no role`. */
	what: string
}

const isGroup = (value: unknown): value is Readonly<Record<string, unknown>> =>
	typeof value === 'object' && value !== null && !Array.isArray(value)

const listed = (words: readonly string[]) =>
	words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}` : words.join('')

const LONGEST_SHOWN = 40
const shown = (value: unknown) => {
	if (Array.isArray(value)) return 'a list'
	if (isGroup(value)) return 'a group'
	const text = JSON.stringify(value) ?? String(value)
	return text.length > LONGEST_SHOWN ? `${text.slice(0, LONGEST_SHOWN)}…` : text
}

// Each option of a choice, any choice in it or type it names opened.
function optionsOf(
	schema: DataSchema,
	whole: WholeSchema,
): Exclude<DataSchema, { $ref: string }>[] {
	if ('anyOf' in schema) return schema.anyOf.flatMap((option) => optionsOf(option, whole))
	if (!('$ref' in schema)) return [schema]
	const [, found] =
		Object.entries(whole.definitions ?? {}).find(
			([name]) => definitionRef(name) === schema.$ref,
		) ?? []
	if (!found) throw new Error(`The schema has no ${schema.$ref}`)
	return optionsOf(found, whole)
}

const KINDS = {
	string: 'text',
	number: 'a number',
	boolean: 'true or false',
	array: 'a list […]',
	object: 'a group {…}',
}
const takes = (option: DataSchema): string[] =>
	'enum' in option ? option.enum.map(shown) : 'type' in option ? [KINDS[option.type]] : []

const isOfKind = (option: DataSchema, value: unknown) =>
	'enum' in option
		? option.enum.some((one) => one === value)
		: 'type' in option
			&& (option.type === 'array'
				? Array.isArray(value)
				: option.type === 'object'
					? isGroup(value)
					: typeof value === option.type)

const under = (key: string | number, faults: readonly Fault[]): Fault[] =>
	faults.map(({ path, what }) => ({ path: [key, ...path], what }))

const tooFew = (length: number, least: string) => (length ? `has fewer than ${least}` : 'is empty')

const inText = ({ pattern, minLength = 0, description }: TextSchema, value: string): Fault[] => {
	if (value.length < minLength)
		return [{ path: [], what: tooFew(value.length, `${minLength} characters`) }]
	if (pattern === undefined || new RegExp(pattern, 'u').test(value)) return []
	const why = description ? `: ${description}` : ''
	return [{ path: [], what: `is ${shown(value)}, which it doesn't take${why}` }]
}

const inNumber = ({ exclusiveMinimum }: NumberSchema, value: number): Fault[] =>
	exclusiveMinimum === undefined || value > exclusiveMinimum
		? []
		: [
				{
					path: [],
					what: `is ${shown(value)}: it takes a number more than ${exclusiveMinimum}`,
				},
			]

const inList = (
	{ items, minItems = 0 }: ListSchema,
	value: readonly unknown[],
	whole: WholeSchema,
): Fault[] =>
	value.length < minItems
		? [{ path: [], what: tooFew(value.length, `${minItems} items`) }]
		: value.flatMap((item, at) => under(at, inPart(items, item, whole)))

const inGroup = (
	{ properties, required, additionalProperties }: GroupSchema,
	value: Readonly<Record<string, unknown>>,
	whole: WholeSchema,
): Fault[] => [
	...required
		.filter((name) => !Object.hasOwn(value, name))
		.map((name) => ({ path: [], what: `has no ${name}` })),
	...Object.entries(value).flatMap(([name, part]) => {
		const takesIt = Object.hasOwn(properties, name) ? properties[name] : additionalProperties
		if (takesIt === false)
			return [{ path: [], what: `has ${name}, which doesn't go with the rest of it` }]
		return takesIt ? under(name, inPart(takesIt, part, whole)) : []
	}),
]

function inPart(schema: DataSchema, value: unknown, whole: WholeSchema): Fault[] {
	const options = optionsOf(schema, whole)
	const alike = options.filter((option) => isOfKind(option, value))
	if (!alike.length)
		return [
			{ path: [], what: `is ${shown(value)}: it takes ${listed(options.flatMap(takes))}` },
		]
	const tried = alike.map((option) => {
		const isNamed = (name: string) =>
			'properties' in option
			&& !!option.properties[name]
			&& Object.hasOwn(option.properties, name)
		return {
			known: isGroup(value) ? Object.keys(value).filter(isNamed).length : 0,
			faults:
				'enum' in option || !('type' in option)
					? []
					: option.type === 'string'
						? inText(option, String(value))
						: option.type === 'number' && typeof value === 'number'
							? inNumber(option, value)
							: option.type === 'array' && Array.isArray(value)
								? inList(option, value, whole)
								: option.type === 'object' && isGroup(value)
									? inGroup(option, value, whole)
									: [],
		}
	})
	if (tried.some(({ faults }) => !faults.length)) return []
	// By the option it's nearest, as TypeScript says it: the one with most of its names, then with least wrong.
	const [nearest] = tried.sort((a, b) => b.known - a.known || a.faults.length - b.faults.length)
	return nearest?.faults ?? []
}

/** What's wrong with a value by its schema: none when it fits. */
export const faultsIn = (schema: WholeSchema, value: unknown): Fault[] =>
	inPart(schema, value, schema)
