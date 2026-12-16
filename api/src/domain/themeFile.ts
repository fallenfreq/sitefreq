// A theme file: T-185's tables written out with names instead of database ids (T-179, "Theme
// files", its format). This checks its shape and the names it can list; the install checks the rest
// (T-180): references that resolve, each value against its property's grammar, types that match,
// the same shape twice. The published JSON Schema and the code's types are made from it.
import { SPEC_PARTS, THEME_PROPERTIES } from '@sitefreq/design-system/themeProperties'
import { TOKENS_IN_FULL } from '@sitefreq/design-system/tokens'
import { VOCABULARY } from '@sitefreq/design-system/vocabulary'
import { z } from 'zod'
import { HTML_ELEMENTS } from './classRules.js'
import {
	COLOUR_FUNCTIONS,
	COLOUR_SPACES,
	isCssType,
	NAMED_COLOURS,
	THEME_FUNCTIONS,
	THEME_KEYWORDS,
	THEME_UNITS,
} from './themeValues.js'

const eachOnce = (list: readonly string[]): boolean => new Set(list).size === list.length
const notEmpty = (map: object): boolean => Object.keys(map).length > 0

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

const NUMBERS_ONLY = 'A colour made only of numbers is written as a colour object'

const number = z.number().meta({ description: 'A number; a yes-or-no value is 1 or 0' })
const withUnit = z
	.strictObject({ value: z.number(), unit: z.enum([...THEME_UNITS]) })
	.meta({ description: 'A number with a unit, `0` too for a length or a time' })
const colour = z
	.strictObject({
		colorSpace: z.enum([...COLOUR_SPACES]),
		components: z.tuple([
			z.union([z.number(), z.literal('none')]),
			z.union([z.number(), z.literal('none')]),
			z.union([z.number(), z.literal('none')]),
		]),
		alpha: z.number().min(0).max(1),
	})
	.meta({
		description:
			"A colour made only of numbers, in the W3C design tokens format's form; never hex, a colour's name or a colour function of numbers",
	})
const text = z.strictObject({ text: z.string() }).meta({
	description: "Text: a decoration's content, or a font's name",
})
const keyword = z
	.string()
	.regex(NAME)
	.meta({
		description:
			'A keyword, in lower case; `transparent`, `currentcolor` and the system colours are keywords',
		examples: [...THEME_KEYWORDS],
	})
	.refine((word) => !NAMED_COLOURS.includes(word), NUMBERS_ONLY)
const separator = z
	.enum([',', '/', '+', '-', '*'])
	.meta({ description: 'A comma, a slash, or a maths sign' })
const readsToken = z
	.strictObject({
		token: z.enum(TOKENS_IN_FULL.map(({ name }) => name)),
		role: z
			.string()
			.regex(/^[a-z][a-zA-Z]*$/)
			.optional()
			.meta({ description: 'One part of a composite token, by its W3C name: `color`' }),
	})
	.meta({ description: "Reads one of the spec's tokens" })
const readsPart = z
	.strictObject({ part: z.string().regex(NAME) })
	.meta({ description: "Reads one of this theme's parts" })
const readsParentPart = z
	.strictObject({ parentPart: z.string().regex(NAME) })
	.meta({ description: "Reads one of the parent theme's parts" })
const readsSpecPart = z
	.strictObject({ specPart: z.enum([...SPEC_PARTS]) })
	.meta({ description: "Reads one of the spec's parts" })

const callsFunction = z
	.strictObject({
		function: z.enum([...THEME_FUNCTIONS]),
		get args(): z.ZodArray<typeof piece> {
			return z.array(piece).min(1)
		},
	})
	.meta({ description: 'A CSS function, by its name without brackets, and what it is given' })
const group = z
	.strictObject({
		get group(): z.ZodArray<typeof piece> {
			return z.array(piece).min(1)
		},
	})
	.meta({ description: 'Brackets in maths' })
const firstSet = z
	.strictObject({
		get firstSet(): z.ZodArray<typeof value> {
			return z.array(value).min(2)
		},
	})
	.meta({ description: 'The first of these that is set' })

const piece = z.union([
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
const value = z.union([piece, z.array(piece).min(2)])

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

// ─── Settings ────────────────────────────────────────────────────────────

const setting = <V extends z.ZodType>(of: V) => z.strictObject({ value: of, note: note.optional() })
const valueSetting = setting(value)
// A rule may clear a part: `null` unsets it there.
const partSetting = setting(value.nullable())

const propertyName = z.enum(THEME_PROPERTIES.map(({ name }): string => name))
const className = z.enum(VOCABULARY.map(({ name }) => name))
const classList = z.array(className).min(1).refine(eachOnce, 'Each class is named once')
const partName = z
	.string()
	.regex(NAME)
	.meta({ description: 'Lower case words joined by hyphens: `fill-alpha`' })

const partMap = z.record(partName, partSetting).refine(notEmpty, 'An empty map is left out')

// ─── A part ──────────────────────────────────────────────────────────────

const part = z
	.strictObject({
		label: z.string().min(1).meta({ description: 'Its name as the editor shows it' }),
		type: z
			.string()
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
	})
	.refine(
		(declared) => declared.default === undefined || declared.formula === undefined,
		'A part has a default or a formula, not both',
	)

// ─── A rule ──────────────────────────────────────────────────────────────

const rule = z
	.strictObject({
		classes: classList.meta({ description: 'The classes the styled element wears' }),
		element: z.enum([...HTML_ELEMENTS]).optional(),
		decoration: z.enum(['before', 'after', 'placeholder']).optional(),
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
		specParts: z
			.partialRecord(z.enum([...SPEC_PARTS]), partSetting)
			.refine(notEmpty, 'An empty map is left out')
			.optional(),
		properties: z
			.partialRecord(propertyName, valueSetting)
			.refine(notEmpty, 'An empty map is left out')
			.optional(),
		makes: z
			.array(propertyName)
			.min(1)
			.refine(eachOnce, 'Each property is named once')
			.optional()
			.meta({ description: 'The properties made from parts that are written on it' }),
		note: note.optional(),
	})
	.refine(
		({ inside, hasChild, has }) => [inside, hasChild, has].filter(Boolean).length <= 1,
		'A rule has at most one of inside, hasChild and has',
	)
	.refine(
		({ parts, parentParts, specParts, properties, makes }) =>
			[parts, parentParts, specParts, properties, makes].some(Boolean),
		'A rule sets or makes at least one thing',
	)

// Each colour function given only numbers (`rgb(255 0 0)`: nothing it reads, works out or starts
// `from`) anywhere in a file, by where it is. Checked over the whole file, as a check on the
// function's own schema would read its own type.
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

export const themeFile = z
	.strictObject({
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
		tokens: z
			.partialRecord(z.enum(TOKENS_IN_FULL.map(({ name }) => name)), setting(tokenValue))
			.refine(notEmpty, 'An empty map is left out')
			.optional()
			.meta({ description: "Values for the spec's tokens, by their whole name" }),
		parts: z
			.record(partName, part)
			.refine(notEmpty, 'An empty map is left out')
			.optional()
			.meta({ description: 'Its own parts, by name' }),
		parentParts: z
			.record(partName, valueSetting)
			.refine(notEmpty, 'An empty map is left out')
			.optional()
			.meta({ description: "Values it gives its parent's parts for the whole theme" }),
		madeProperties: z
			.partialRecord(propertyName, valueSetting)
			.refine(notEmpty, 'An empty map is left out')
			.optional()
			.meta({ description: 'The properties it makes from parts, each with its formula' }),
		rules: z.array(rule).min(1).optional(),
	})
	.refine(({ parts, class: themeClass }) => !parts || themeClass, {
		message: 'A theme with parts needs a class',
		path: ['class'],
	})
	.refine(({ parentParts, parent }) => !parentParts || parent, {
		message: "Values for a parent's parts need a parent",
		path: ['parent'],
	})
	.superRefine((file, context) => {
		for (const path of coloursOfNumbers(file))
			context.addIssue({ code: 'custom', message: NUMBERS_ONLY, path })
	})

export type ThemeFile = z.infer<typeof themeFile>
