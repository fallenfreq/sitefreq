// A theme file: T-185's tables written out with names instead of database ids (T-179, "Theme
// files", its format). This checks its shape and the names it can list; the install checks the rest
// (T-180): references that resolve, each value against its property's grammar, types that match,
// the same shape twice. The published JSON Schema and the code's types are made from it.
import {
	ELEMENTS_WITH_A_THEME_LOOK,
	GENERIC_BOXES,
	PSEUDO_ELEMENTS_WITH_A_THEME_LOOK,
} from '@sitefreq/design-system/elements'
import { SPEC_PARTS, THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { findToken, TOKENS_IN_FULL, type TokenKind } from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { z } from 'zod'
import {
	COLOUR_FUNCTIONS,
	COLOUR_SPACES,
	isCssType,
	NAMED_COLOURS,
	THEME_FUNCTIONS,
	THEME_KEYWORDS,
	THEME_UNITS,
} from './themeValues.js'

// ─── Checks JSON Schema can say too ──────────────────────────────────────
// Each carries JSON Schema's words for it, so the published schema refuses what this does and a
// code editor flags it as the file is written. The two not said there are marked where they are.

const eachOnce = <List extends z.ZodArray<z.ZodType<string>>>(list: List, message: string) =>
	list
		.refine((items) => new Set(items).size === items.length, message)
		.meta({ uniqueItems: true })
const notEmpty = <Map extends z.ZodType<object>>(map: Map) =>
	map
		.refine((entries) => Object.keys(entries).length > 0, 'An empty map is left out')
		.meta({ minProperties: 1 })

// A rule between an object's keys, by which of them are written.
interface KeysRule<Key extends string> {
	holds: (written: object) => boolean
	message: string
	path?: Key[]
	jsonSchema: z.core.JSONSchema.JSONSchema
}
const atMostOne = <const Key extends string>(
	keys: readonly Key[],
	message: string,
): KeysRule<Key> => ({
	holds: (written) => keys.filter((key) => key in written).length <= 1,
	message,
	jsonSchema: {
		not: {
			anyOf: keys.flatMap((key, at) =>
				keys.slice(at + 1).map((other) => ({ required: [key, other] })),
			),
		},
	},
})
const atLeastOne = <const Key extends string>(
	keys: readonly Key[],
	message: string,
): KeysRule<Key> => ({
	holds: (written) => keys.some((key) => key in written),
	message,
	jsonSchema: { anyOf: keys.map((key) => ({ required: [key] })) },
})
const needs = <const Key extends string>(
	key: Key,
	needed: Key,
	message: string,
): KeysRule<Key> => ({
	holds: (written) => !(key in written) || needed in written,
	message,
	path: [needed],
	jsonSchema: { dependentRequired: { [key]: [needed] } },
})
const withKeysRules = <Shape extends z.core.$ZodShape>(
	object: z.ZodObject<Shape, z.core.$strict>,
	rules: KeysRule<keyof Shape & string>[],
) =>
	object
		.superRefine((written, context) => {
			for (const { holds, message, path = [] } of rules)
				if (!holds(written)) context.addIssue({ code: 'custom', message, path })
		})
		.meta({ allOf: rules.map(({ jsonSchema }) => jsonSchema) })

// Lower case words joined by hyphens: a theme's class, and its parts' names.
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const note = z
	.string()
	.min(1)
	.meta({ description: 'Why it is as it is: for the people who keep the theme' })

// ─── A value ─────────────────────────────────────────────────────────────
// CSS's own value as css-tree reads it: one piece, or a run of pieces in order, where CSS's
// separators (comma, slash, the maths signs) are pieces of the run. Each piece is one of css-tree's,
// written in the format's own forms, and the format's reads take the place of `var()`.
//
// A piece's description sits on its own key, never on the piece: a code editor shows the
// description of what a key's value matches in place of the key's own.

const NUMBERS_ONLY = 'A colour made only of numbers is written as a colour object'

const number = z.number()
const withUnit = z.strictObject({
	value: z.number(),
	unit: z
		.enum([...THEME_UNITS])
		.meta({ description: 'A number with a unit, `0` too for a length or a time' }),
})
const colour = z.strictObject({
	colorSpace: z.enum([...COLOUR_SPACES]).meta({
		description:
			"A colour made only of numbers, in the W3C design tokens format's form; never hex, a colour's name or a colour function of numbers",
	}),
	components: z.tuple([
		z.union([z.number(), z.literal('none')]),
		z.union([z.number(), z.literal('none')]),
		z.union([z.number(), z.literal('none')]),
	]),
	alpha: z.number().min(0).max(1),
})
const text = z.strictObject({
	text: z.string().meta({ description: "Text: a decoration's content, or a font's name" }),
})
const keyword = z
	.string()
	.regex(NAME)
	.meta({ examples: [...THEME_KEYWORDS] })
	.refine((word) => !NAMED_COLOURS.includes(word), NUMBERS_ONLY)
	.meta({ not: { enum: [...NAMED_COLOURS] } })
const separator = z.enum([',', '/', '+', '-', '*'])
const readsToken = z
	.strictObject({
		token: z
			.enum(TOKENS_IN_FULL.map(({ name }) => name))
			.meta({ description: "Reads one of the spec's tokens" }),
		role: z
			.string()
			.regex(/^[a-z][a-zA-Z]*$/)
			.optional()
			.meta({ description: 'One part of a composite token, by its W3C name: `color`' }),
	})
	// Said in the published schema by `rolesJsonSchema`, as the shapes are defined after it.
	.superRefine(({ token, role }, context) => {
		if (role === undefined) return
		const pieces = piecesOfToken(token)
		if (!pieces.includes(role))
			context.addIssue({
				code: 'custom',
				path: ['role'],
				message:
					pieces.length === 0
						? `${token} has no pieces to read`
						: `${token}'s pieces are ${pieces.join(', ')}`,
			})
	})
const readsPart = z.strictObject({
	part: z.string().regex(NAME).meta({ description: "Reads one of this theme's parts" }),
})
const readsParentPart = z.strictObject({
	parentPart: z
		.string()
		.regex(NAME)
		.meta({ description: "Reads one of the parent theme's parts" }),
})
const readsSpecPart = z.strictObject({
	specPart: z.enum([...SPEC_PARTS]).meta({ description: "Reads one of the spec's parts" }),
})

const callsFunction = z.strictObject({
	function: z.enum([...THEME_FUNCTIONS]).meta({
		description: 'A CSS function, by its name without brackets',
	}),
	get args(): z.ZodArray<typeof piece> {
		return z.array(piece).min(1).meta({ description: 'What the function is given' })
	},
})
const group = z.strictObject({
	get group(): z.ZodArray<typeof piece> {
		return z.array(piece).min(1).meta({ description: 'Brackets in maths' })
	},
})
const firstSet = z.strictObject({
	get firstSet(): z.ZodArray<typeof value> {
		return z.array(value).min(2).meta({ description: 'The first of these that is set' })
	},
})

const piece = z
	.union([
		number,
		withUnit,
		colour,
		text,
		keyword,
		separator,
		readsToken,
		readsPart,
		readsParentPart,
		readsSpecPart,
		callsFunction,
		group,
		firstSet,
	])
	.meta({ id: 'piece' })
const value = z.union([piece, z.array(piece).min(2)]).meta({ id: 'value' })

// A shadow token's value: the W3C format's shadow, or a list of them.
const shadow = z.strictObject({
	color: value,
	offsetX: value,
	offsetY: value,
	blur: value,
	spread: value,
	inset: z.literal(true).optional(),
})
const tokenValue = z.union([value, shadow, z.array(shadow).min(2)])

// A composite value's shape, by the kind of token that holds it: its pieces are the shape's keys,
// which a token read's role names and the stylesheet writes one by one. A new composite shape
// needs only its line here.
const COMPOSITE_SHAPES = { shadow } satisfies Partial<Record<TokenKind, z.ZodObject>>
type CompositeKind = keyof typeof COMPOSITE_SHAPES
const isCompositeKind = (kind: TokenKind): kind is CompositeKind => kind in COMPOSITE_SHAPES

// The shape of a token's value when it is composite.
export function compositeShapeOf(token: string) {
	const kind = findToken(token)?.kind
	return kind === undefined || !isCompositeKind(kind) ? undefined : COMPOSITE_SHAPES[kind]
}
const piecesOfToken = (token: string): string[] => compositeShapeOf(token)?.keyof().options ?? []

// The role check in JSON Schema's words: no role, or one of the pieces of its token's shape.
const rolesJsonSchema = (): z.core.JSONSchema.JSONSchema => ({
	anyOf: [
		{ not: { required: ['role'] } },
		...Object.values(COMPOSITE_SHAPES).map((shape) => ({
			properties: {
				token: {
					enum: TOKENS_IN_FULL.map(({ name }) => name).filter(
						(name) => compositeShapeOf(name) === shape,
					),
				},
				role: { enum: shape.keyof().options },
			},
		})),
	],
})

export type ThemeValue = z.infer<typeof value>
export type ThemeTokenValue = z.infer<typeof tokenValue>

// ─── Settings ────────────────────────────────────────────────────────────

// The value's description is here, not on its shared definition (see "A value", above).
const setting = <V extends z.ZodType>(of: V) =>
	z.strictObject({
		value: of.meta({
			description:
				"CSS's own value: one piece, or a run of pieces in order, with commas, slashes and maths signs as pieces. Keywords are in lower case (`transparent`, `currentcolor` and the system colours are keywords); a yes-or-no value is 1 or 0",
		}),
		note: note.optional(),
	})
const valueSetting = setting(value)
// A rule may clear a part or a spec part: `null` unsets it there.
const clearableValue = value.nullable()
const partSetting = setting(clearableValue)

// Each setting's value as the file holds it, for what reads a stored one back (storedValue.ts):
// a token's; a rule's part or spec part, which may be cleared; and the rest (a property, and a
// part's default, formula or theme-wide value).
export { clearableValue as themeClearableValue, tokenValue as themeTokenValue, value as themeValue }

const propertyName = z.enum(THEME_PROPERTIES.map(({ name }): string => name))
const className = z.enum(VOCABULARY.map(({ name }) => name))
const classList = eachOnce(z.array(className).min(1), 'Each class is named once')
const partName = z
	.string()
	.regex(NAME)
	.meta({ description: 'Lower case words joined by hyphens: `fill-alpha`' })

const partMap = notEmpty(z.record(partName, partSetting))

// ─── A part ──────────────────────────────────────────────────────────────

const part = withKeysRules(
	z.strictObject({
		label: z.string().min(1).meta({ description: 'Its name as the editor shows it' }),
		type: z
			.string()
			// Not said in the published schema.
			.refine(isCssType, "A type in CSS's notation, naming types and properties CSS has")
			.meta({
				description:
					"What values it takes, in CSS's own notation: `<color>`, `<length>`, `<shadow>#`; a yes-or-no part is `<integer [0,1]>`",
				examples: [
					'<color>',
					'<length>',
					'<number>',
					'<percentage>',
					'<line-style>',
					'<shadow>#',
					'<integer [0,1]>',
				],
			}),
		passesDown: z
			.literal(true)
			.optional()
			.meta({ description: 'Whether boxes inside take it on' }),
		default: value.optional().meta({ description: 'Its value where no rule sets it' }),
		formula: value.optional().meta({
			description: 'What it is worked out from, for a part no rule sets',
		}),
		note: note.optional(),
	}),
	[atMostOne(['default', 'formula'], 'A part has a default or a formula, not both')],
)

// ─── A rule ──────────────────────────────────────────────────────────────

const rule = withKeysRules(
	z.strictObject({
		classes: classList.meta({ description: 'The classes the styled element wears' }),
		element: z.enum([...ELEMENTS_WITH_A_THEME_LOOK, ...GENERIC_BOXES]).optional(),
		decoration: z.enum([...PSEUDO_ELEMENTS_WITH_A_THEME_LOOK]).optional(),
		keyboardFocus: z
			.literal(true)
			.optional()
			.meta({ description: 'Only while it has focus from the keyboard' }),
		inside: classList.optional().meta({ description: 'Only inside an element wearing these' }),
		hasChild: classList.optional().meta({
			description: 'Only when a child wears these',
		}),
		has: classList.optional().meta({
			description: 'Only when something within wears these',
		}),
		parts: partMap.optional(),
		parentParts: partMap.optional(),
		specParts: notEmpty(z.partialRecord(z.enum([...SPEC_PARTS]), partSetting)).optional(),
		properties: notEmpty(z.partialRecord(propertyName, valueSetting)).optional(),
		makes: eachOnce(z.array(propertyName).min(1), 'Each property is named once')
			.optional()
			.meta({ description: 'The properties made from parts that are written on it' }),
		note: note.optional(),
	}),
	[
		atMostOne(
			['inside', 'hasChild', 'has'],
			'A rule has at most one of inside, hasChild and has',
		),
		atLeastOne(
			['parts', 'parentParts', 'specParts', 'properties', 'makes'],
			'A rule sets or makes at least one thing',
		),
	],
)

// Each colour function given only numbers (`rgb(255 0 0)`: nothing it reads, works out or starts
// `from`) anywhere in a file, by where it is. Checked over the whole file, as a check on the
// function's own schema would read its own type. Not said in the published schema.
function* coloursOfNumbers(
	at: unknown,
	path: (string | number)[] = [],
): Generator<(string | number)[]> {
	if (Array.isArray(at)) {
		for (const [index, item] of at.entries()) yield* coloursOfNumbers(item, [...path, index])
		return
	}
	if (typeof at !== 'object' || at === null) return
	if (
		'function' in at
		&& typeof at.function === 'string'
		&& COLOUR_FUNCTIONS.includes(at.function)
		&& 'args' in at
		&& Array.isArray(at.args)
		&& at.args.every(
			(arg) =>
				typeof arg === 'number'
				|| (typeof arg === 'string' && arg !== 'from')
				|| (typeof arg === 'object' && arg !== null && 'unit' in arg),
		)
	)
		yield path
	for (const [key, inner] of Object.entries(at)) yield* coloursOfNumbers(inner, [...path, key])
}

// ─── The theme ───────────────────────────────────────────────────────────

export const themeFile = withKeysRules(
	z.strictObject({
		$schema: z.string().optional().meta({
			description: "The published schema's address, for code editors; never stored",
		}),
		format: z.literal(1).meta({ description: "The file format's version" }),
		id: z.uuid().meta({ description: "The theme's ID: one exact release of it" }),
		name: z.string().min(1),
		class: z.string().regex(NAME).optional().meta({
			description: 'Its class; needed when it has parts, as their names are made from it',
		}),
		version: z.string().min(1),
		parent: z.uuid().optional().meta({
			description: 'The ID of the theme it is built on; left out for a main theme',
		}),
		note: note.optional(),
		tokens: notEmpty(
			z.partialRecord(z.enum(TOKENS_IN_FULL.map(({ name }) => name)), setting(tokenValue)),
		)
			.optional()
			.meta({ description: "Values for the spec's tokens, by their whole name" }),
		parts: notEmpty(z.record(partName, part))
			.optional()
			.meta({ description: 'Its own parts, by name' }),
		parentParts: notEmpty(z.record(partName, valueSetting))
			.optional()
			.meta({ description: "Values it gives its parent's parts for the whole theme" }),
		madeProperties: notEmpty(z.partialRecord(propertyName, valueSetting))
			.optional()
			.meta({ description: 'The properties it makes from parts, each with its formula' }),
		rules: z.array(rule).min(1).optional(),
	}),
	[
		needs('parts', 'class', 'A theme with parts needs a class'),
		needs('parentParts', 'parent', "Values for a parent's parts need a parent"),
	],
)
	.superRefine((file, context) => {
		for (const path of coloursOfNumbers(file))
			context.addIssue({ code: 'custom', message: NUMBERS_ONLY, path })
	})
	.meta({
		title: 'Sitefreq theme file',
		description:
			"A theme for Sitefreq's design system. Installing it also checks what this can't: references that resolve, each value against its property's grammar, a part's type, a colour function given only numbers, types that match, the same rule shape twice, and the app's own limits.",
	})

export type ThemeFile = z.infer<typeof themeFile>

// The published JSON Schema made from it: what a code editor checks a theme file against and
// explains on hover.
export const themeFileJsonSchema = (): z.core.JSONSchema.JSONSchema =>
	z.toJSONSchema(themeFile, {
		io: 'input',
		override: ({ zodSchema, jsonSchema }) => {
			if (zodSchema === readsToken) Object.assign(jsonSchema, rolesJsonSchema())
		},
	})
