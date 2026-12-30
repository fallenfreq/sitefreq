// What a component on a page is given for its settings (T-003). A block keeps each setting as it's written,
// as text, so nothing written is lost; here it's read by what the setting takes. One rule, wherever a block is
// drawn: a component is never given a value its type refuses, only its own default in place of it, and
// without one that fits for a setting it needs, it isn't drawn.
import type { ComponentSetting } from '@sitefreq/shared/componentSettings'
import {
	asWritten,
	dataInText,
	filled,
	spacedDataInText,
	valueAt,
	type DataValues,
} from '@sitefreq/shared/dataInText'
import { faultsIn, type Fault, type WholeSchema } from '@sitefreq/shared/dataSchema'

export type Settings = Readonly<Record<string, ComponentSetting>>

/** Something wrong with one of a block's settings, in words. */
export interface SettingFault {
	setting: string
	message: string
}

interface Given {
	/** The component's props: each setting that fits, and the block's other attributes as they are. */
	props: Record<string, unknown>
	faults: SettingFault[]
	/** Whether it has all it needs. */
	canDraw: boolean
}

// `team, item 2`: a list's items counted from 1.
const placeOf = (setting: string, path: Fault['path']) =>
	[setting, ...path.map((step) => (typeof step === 'number' ? `item ${step + 1}` : step))].join(
		', ',
	)

// Each text in a value, changed.
const mapTexts = (value: unknown, change: (text: string) => string): unknown =>
	typeof value === 'string'
		? change(value)
		: Array.isArray(value)
			? value.map((item) => mapTexts(item, change))
			: typeof value === 'object' && value !== null
				? Object.fromEntries(
						Object.entries(value).map(([name, part]) => [name, mapTexts(part, change)]),
					)
				: value

type Parsed = { value: unknown } | { why: string }
/** Text read as JSON. */
export const parsed = (text: string): Parsed => {
	try {
		return { value: JSON.parse(text) }
	} catch (error) {
		return { why: error instanceof Error ? error.message : String(error) }
	}
}

interface Read {
	/** What's written, as the setting takes it. */
	value?: unknown
	/** What's wrong, said after the place. */
	wrong: Fault[]
	/** The names in it that the site's data has no value for. */
	missing: string[]
}
const wrongWith = (what: string): Read => ({ wrong: [{ path: [], what }], missing: [] })

// In order: all of it a value of the site's data; JSON, where that fits; the text as it is.
function read(takes: WholeSchema, written: unknown, values: DataValues): Read {
	const missing: string[] = []
	const checked = (value: unknown): Read => ({ value, wrong: faultsIn(takes, value), missing })
	// A page saved before settings were kept as text holds its numbers as numbers.
	if (typeof written !== 'string') return checked(written)

	const [place] = dataInText(written)
	if (place && asWritten(place.path) === written) {
		const value = valueAt(values, place.path)
		return value === undefined
			? wrongWith(`is ${written}, and the site's data has nothing there`)
			: checked(value)
	}
	const fill = (text: string) =>
		filled(text, values, (path) => {
			if (!missing.includes(path)) missing.push(path)
			return ''
		})
	const json = parsed(written)
	const asJson =
		'value' in json && typeof json.value !== 'string'
			? checked(mapTexts(json.value, fill))
			: undefined
	if (asJson && !asJson.wrong.length) return asJson
	const asText = checked(fill(written))
	if (!asText.wrong.length) return asText
	// What it was meant as, so what's said is about that: a list or a group starts as JSON's do.
	if (/^\s*[[{]/.test(written))
		return asJson ?? wrongWith(`isn't right as JSON${'why' in json ? `: ${json.why}` : ''}`)
	return asJson ?? asText
}

/** What a block's component is given, by what its settings take and the site's data. */
export function giveSettings(
	settings: Settings,
	attributes: Readonly<Record<string, unknown>>,
	values: DataValues,
): Given {
	const props = Object.fromEntries(
		Object.entries(attributes).filter(([name]) => !Object.hasOwn(settings, name)),
	)
	const faults: SettingFault[] = []
	let canDraw = true
	for (const [setting, { takes, isRequired }] of Object.entries(settings)) {
		const say = (message: string) => faults.push({ setting, message })
		const undrawn = isRequired ? " Visitors don't see this block until it's right." : ''
		const written = attributes[setting] ?? null
		if (written === null) {
			if (!isRequired) continue
			canDraw = false
			say(`It needs ${setting}.${undrawn}`)
			continue
		}
		const { value, wrong, missing } = read(takes, written, values)
		const [first, ...others] = wrong
		// With spaces it names nothing, which is what's wrong whatever it was then read as.
		const [spaced] = typeof written === 'string' ? spacedDataInText(written) : []
		if (spaced)
			say(
				`Saved data is written with no spaces inside: ${asWritten(spaced.path)}.${first ? undrawn : ''}`,
			)
		if (first) {
			if (isRequired) canDraw = false
			if (spaced) continue
			const more = others.length ? ` (and ${others.length} more)` : ''
			say(`${placeOf(setting, first.path)} ${first.what}${more}.${undrawn}`)
			continue
		}
		props[setting] = value
		for (const path of missing)
			say(`The site's data has no text or number at ${path}, which ${setting} has.`)
	}
	return { props, faults, canDraw }
}
