import type { Attributes } from '@tiptap/core'
import { ownDefault, settingAsWritten, settingsOf } from './keptSettings'

/** What a block keeps for a setting: null where it isn't set, its component's own default being the same. */
export const settingToKeep = (component: object, name: string, value: unknown): string | null => {
	if (value === null || value === undefined) return null
	const written = settingAsWritten(value)
	return written === ownDefault(component, name) ? null : written
}

/**
 * A component's settings as its block's attributes in the editor, each kept as it's written, whatever it
 * is. TipTap's own reading makes a number of `007`, and refuses what doesn't fit.
 */
export const settingAttributes = (component: object): Attributes =>
	Object.fromEntries(
		Object.keys(settingsOf(component)).map((name) => {
			const keep = (value: unknown) => settingToKeep(component, name, value)
			return [
				name,
				{
					default: null,
					parseHTML: (element: HTMLElement) => keep(element.getAttribute(name)),
					renderHTML: (attributes: Record<string, unknown>) => {
						const kept = keep(attributes[name])
						return kept === null ? {} : { [name]: kept }
					},
				},
			]
		}),
	)
