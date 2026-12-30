import { KEPT_AS, type ComponentSettings } from '@sitefreq/shared/componentSettings'
import type { Settings } from './giveSettings'

/** What the build kept on a component; nothing on one it didn't make from a `.vue` file. */
export const keptOn = (component: object): ComponentSettings | undefined =>
	(component as { [KEPT_AS]?: ComponentSettings })[KEPT_AS]

/** A page component's settings; startup has checked it has them (pageComponents.ts). */
export function settingsOf(component: object): Settings {
	const kept = keptOn(component)
	if (!kept) throw new Error("A page component has no settings kept on it by the site's build")
	return kept.settings
}

/** How a setting is written: as text, one kept as anything else as its JSON. */
export const settingAsWritten = (value: unknown): string =>
	typeof value === 'string' ? value : JSON.stringify(value)

/**
 * A setting's own default, as it's written, where it's plain data in the component's code; null where
 * there's none, or the component works it out (a function).
 */
export function ownDefault(component: object, name: string): string | null {
	const { props } = component as { props?: Record<string, { default?: unknown } | null> }
	const value = props?.[name]?.default
	return value === undefined || typeof value === 'function' ? null : settingAsWritten(value)
}
