// Reading the text styles (docs/design-system/essentials/page-format.md, "Text styles") off a
// page's classes and inline styles. The text style mark, the Font tool and the code view's check
// read them here, so each tells a look from a span's own class the same way.

import {
	LOOK_SETTINGS,
	LOOKS,
	type Look,
	type LookSetting,
} from '@sitefreq/design-system/textLooks'

// The setting a class is a look for, and its step name, or null when it isn't a look.
export const readLook = (className: string): { setting: LookSetting; name: string } | null => {
	for (const setting of LOOK_SETTINGS) {
		const { prefix, slots }: Look = LOOKS[setting]
		if (!className.startsWith(prefix)) continue
		const name = className.slice(prefix.length)
		if (slots.includes(name)) return { setting, name }
	}
	return null
}

// The looks in a class list, the first of each setting.
export const looksIn = (classes: string): Partial<Record<LookSetting, string>> => {
	const looks: Partial<Record<LookSetting, string>> = {}
	for (const className of classes.split(/\s+/)) {
		const look = readLook(className)
		if (look) looks[look.setting] ??= look.name
	}
	return looks
}

export const lookClass = (setting: LookSetting, name: string) => `${LOOKS[setting].prefix}${name}`

const LOOK_PROPERTIES: string[] = LOOK_SETTINGS.flatMap((setting) => LOOKS[setting].property ?? [])

// Whether a style property is one a look sets (`color`, `font-size`), as a reader of CSS names it.
export const isLookProperty = (property: string) => LOOK_PROPERTIES.includes(property)

// Whether a span is text styles, not an inline node: no id, and everything on it a look, with at
// least one (a step only beside a colour class). Its inline style's properties come from the
// reader's own reading of CSS (the browser's, CSSTree's).
export const isTextLooks = (span: { hasId: boolean; classes: string[]; properties: string[] }) => {
	if (span.hasId) return false
	const settings = span.classes.map((className) => readLook(className)?.setting)
	if (settings.includes(undefined)) return false
	if (settings.includes('alpha') && !settings.includes('color')) return false
	if (!span.properties.every(isLookProperty)) return false
	return settings.length + span.properties.length > 0
}
