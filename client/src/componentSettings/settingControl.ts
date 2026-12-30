import type { DataSchema } from '@sitefreq/shared/dataSchema'
import { parsed } from './giveSettings'

/** What the Attributes panel shows a setting's value in. */
export type Control =
	{ is: 'choice'; values: readonly string[] } | { is: 'number' | 'yes or no' | 'text' | 'json' }

// A list or a group, or one among what it takes, is written as JSON.
const isJson = (takes: DataSchema): boolean =>
	'anyOf' in takes
		? takes.anyOf.some(isJson)
		: '$ref' in takes
			|| ('type' in takes && (takes.type === 'array' || takes.type === 'object'))

// As a setting's text is read, so a number box never holds one that's refused.
const isNumber = (written: string) => {
	const json = parsed(written)
	return 'value' in json && typeof json.value === 'number'
}

/**
 * The control for a setting by what it takes, given its value as it's written, or its default. A value its
 * control can't show (`{{home_columns}}`, or one that doesn't fit) has a text box, so it's seen.
 */
export function controlFor(takes: DataSchema, written: string | null): Control {
	const text: Control = { is: 'text' }
	if (isJson(takes)) return { is: 'json' }
	if ('enum' in takes) {
		const values = takes.enum.map(String)
		return written === null || values.includes(written) ? { is: 'choice', values } : text
	}
	if (!('type' in takes)) return text
	if (takes.type === 'number')
		return written === null || isNumber(written) ? { is: 'number' } : text
	if (takes.type === 'boolean')
		return written === null || written === 'true' || written === 'false'
			? { is: 'yes or no' }
			: text
	return text
}
