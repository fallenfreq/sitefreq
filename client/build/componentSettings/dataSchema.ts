// A TypeScript type of plain data as JSON Schema (@sitefreq/shared/dataSchema), or why it isn't plain data:
// text, numbers, true or false, fixed choices, null, lists and groups of them. A function, a class, `any` or
// anything else a page's JSON can't hold stops the reading there: a component's props can lead into the
// whole app's types.
//
// A property's comment can ask more of it, by the tags JSON Schema's tools share: `@pattern`,
// `@minLength`, `@minItems` and `@exclusiveMinimum`. Its words are then what's said of a value that doesn't fit.
import { definitionRef, type DataSchema, type WholeSchema } from '@sitefreq/shared/dataSchema'
import ts from 'typescript'

const { TypeFlags } = ts
const FIXED =
	TypeFlags.StringLiteral | TypeFlags.NumberLiteral | TypeFlags.BooleanLiteral | TypeFlags.Null
// An optional property's type has `undefined` beside its own; `?: never` leaves only it.
const NOTHING = TypeFlags.Undefined | TypeFlags.Never

export class NotData extends Error {}
/** A type whose name TypeScript can't find, such as one in a file not made yet. */
export class NotFound extends NotData {}

/** What a property's comment adds to its type. */
export interface Asked {
	description: string
	tags: readonly { name: string; text?: string | undefined }[]
}

const numberIn = (text: string | undefined, tag: string) => {
	const number = Number(text)
	if (!Number.isInteger(number) || number < 1)
		throw new Error(`@${tag} needs a whole number, 1 or more, not "${text ?? ''}"`)
	return number
}

const anyNumberIn = (text: string | undefined, tag: string) => {
	const number = Number(text)
	if (text === undefined || text === '' || !Number.isFinite(number))
		throw new Error(`@${tag} needs a number, not "${text ?? ''}"`)
	return number
}

// What each tag adds to the one kind of schema it's for; null for any other.
const TAGS: Record<
	string,
	(schema: DataSchema, text: string | undefined, asked: Asked) => DataSchema | null
> = {
	exclusiveMinimum: (schema, text) =>
		'type' in schema && schema.type === 'number'
			? { ...schema, exclusiveMinimum: anyNumberIn(text, 'exclusiveMinimum') }
			: null,
	minItems: (schema, text) =>
		'type' in schema && schema.type === 'array'
			? { ...schema, minItems: numberIn(text, 'minItems') }
			: null,
	minLength: (schema, text) =>
		'type' in schema && schema.type === 'string'
			? { ...schema, minLength: numberIn(text, 'minLength') }
			: null,
	pattern: (schema, text = '', { description }) => {
		if (!('type' in schema) || schema.type !== 'string') return null
		// One that isn't a regular expression stops the build here, not a page as it's drawn.
		new RegExp(text, 'u')
		return { ...schema, pattern: text, description: description.trim() }
	},
}

// Of a choice, a tag is asked of those of its kind.
const withTag = (schema: DataSchema, add: (option: DataSchema) => DataSchema | null) => {
	if (!('anyOf' in schema)) return add(schema)
	const anyOf = schema.anyOf.map((option) => add(option) ?? option)
	return anyOf.some((option, at) => option !== schema.anyOf[at]) ? { anyOf } : null
}
const withAsked = (schema: DataSchema, asked: Asked): DataSchema =>
	asked.tags.reduce((made, { name, text }) => {
		const tag = TAGS[name]
		if (!tag) return made
		const added = withTag(made, (option) => tag(option, text?.trim(), asked))
		if (!added) throw new Error(`@${name} is on a type it isn't for`)
		return added
	}, schema)

/**
 * The type's schema; throws `NotData` for one that isn't plain data. `readFrom` is told each file it
 * was read from.
 */
export function dataSchemaOf(
	type: ts.Type,
	asked: Asked,
	checker: ts.TypeChecker,
	readFrom: (file: string) => void,
): WholeSchema {
	const definitions: Record<string, DataSchema> = {}
	// The groups and choices being read, outermost first, and the names of those met again inside
	// themselves.
	const open: ts.Type[] = []
	const names = new Map<ts.Type, string>()

	const refuse = (refused: ts.Type, at: string): never => {
		const written = checker.typeToString(refused)
		const what = `${at ? `its ${at}` : 'it'} is ${written}`
		// It's `any` to TypeScript, but for its name.
		if (refused.flags & TypeFlags.Any && written !== 'any')
			throw new NotFound(`${what}, which can't be found`)
		throw new NotData(`${what}, which isn't plain data`)
	}

	const fixedValue = (one: ts.Type) =>
		one.isStringLiteral() || one.isNumberLiteral()
			? one.value
			: one.flags & TypeFlags.Null
				? null
				: checker.typeToString(one) === 'true'
	// `boolean` is `true` and `false` to TypeScript, so they're put back together.
	const fixedChoices = (fixed: readonly ts.Type[]): DataSchema[] => {
		const booleans = fixed.filter(({ flags }) => flags & TypeFlags.BooleanLiteral)
		const others =
			booleans.length === 2 ? fixed.filter((one) => !booleans.includes(one)) : fixed
		return [
			...(others.length ? [{ enum: others.map(fixedValue) }] : []),
			...(booleans.length === 2 ? [{ type: 'boolean' } as const] : []),
		]
	}
	const partsOf = (union: ts.UnionType) => union.types.filter(({ flags }) => !(flags & NOTHING))
	const choice = (union: ts.UnionType, at: string): DataSchema => {
		const parts = partsOf(union)
		const options = [
			...fixedChoices(parts.filter(({ flags }) => flags & FIXED)),
			...parts.filter(({ flags }) => !(flags & FIXED)).map((part) => read(part, at)),
		]
		const [only] = options
		return only && options.length === 1 ? only : { anyOf: options }
	}

	const group = (one: ts.Type, at: string): DataSchema => {
		const inside = (name: string) => (at ? `${at}.${name}` : name)
		const properties: Record<string, DataSchema | false> = {}
		const required: string[] = []
		for (const property of one.getProperties()) {
			const { name } = property
			const ofProperty = checker.getTypeOfSymbol(property)
			if (ofProperty.flags & NOTHING) {
				properties[name] = false
				continue
			}
			const asked: Asked = {
				description: ts.displayPartsToString(property.getDocumentationComment(checker)),
				tags: property
					.getJsDocTags(checker)
					.map((tag) => ({ name: tag.name, text: ts.displayPartsToString(tag.text) })),
			}
			properties[name] = withAsked(read(ofProperty, inside(name)), asked)
			if (!(property.flags & ts.SymbolFlags.Optional)) required.push(name)
		}
		const indexes = checker.getIndexInfosOfType(one)
		const byText = indexes.find(({ keyType }) => keyType.flags & TypeFlags.String)
		if (indexes.length > (byText ? 1 : 0)) return refuse(one, at)
		return {
			type: 'object',
			properties,
			required,
			...(byText && { additionalProperties: read(byText.type, inside('*')) }),
		}
	}

	const inFull = (one: ts.Type, at: string): DataSchema => {
		if (one.isUnion()) return choice(one, at)
		if (checker.isTupleType(one)) return refuse(one, at)
		const isObject = one.flags & (TypeFlags.Object | TypeFlags.Intersection)
		const isCode = one.getCallSignatures().length || one.getConstructSignatures().length
		return isObject && !isCode && !one.isClass() ? group(one, at) : refuse(one, at)
	}

	function read(one: ts.Type, at: string): DataSchema {
		for (const symbol of [one.aliasSymbol, one.symbol])
			for (const declaration of symbol?.declarations ?? [])
				readFrom(declaration.getSourceFile().fileName)
		// One that's optional is itself or `undefined` to TypeScript, which is no choice.
		const [only, ...others] = one.isUnion() ? partsOf(one) : []
		if (only && !others.length) return read(only, at)
		if (one.flags & FIXED) return { enum: [fixedValue(one)] }
		if (one.flags & TypeFlags.String) return { type: 'string' }
		if (one.flags & TypeFlags.Number) return { type: 'number' }
		if (checker.isArrayType(one)) {
			const item = checker.getIndexTypeOfType(one, ts.IndexKind.Number)
			return item ? { type: 'array', items: read(item, `${at}[]`) } : refuse(one, at)
		}
		// One that holds itself is named, and says its own name where it does: not a list, whose own tags
		// are asked of it wherever it is.
		if (open.includes(one)) {
			const name = names.get(one) ?? `type${names.size + 1}`
			names.set(one, name)
			return { $ref: definitionRef(name) }
		}
		open.push(one)
		const schema = inFull(one, at)
		open.pop()
		const name = names.get(one)
		if (name === undefined) return schema
		definitions[name] = schema
		return { $ref: definitionRef(name) }
	}

	const schema = withAsked(read(type, ''), asked)
	return Object.keys(definitions).length ? { ...schema, definitions } : schema
}
