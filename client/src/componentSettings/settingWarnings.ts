// What's wrong with the settings of a page's component blocks: as warnings beside the page rules'
// (pageWarnings.ts), and marked in the code view. It's about the site's own components and data, so not a
// rule of the design system's.
import type { ComponentData } from '#/config/editor/editorComponents'
import type { OtherCheck } from '#/editor/extensions/pageWarnings'
import type { PageWarning } from '#/editor/pageRules'
import { onDataChange } from '#/siteData/siteData'
import type { DataValues } from '@sitefreq/shared/dataInText'
import type { Node as PMNode } from '@tiptap/pm/model'
import { giveSettings, type SettingFault, type Settings } from './giveSettings'
import { settingsOf } from './keptSettings'

const RULE = 'setting'

/** That check for the page's warnings, made again as the data changes. */
export function settingsCheck(
	components: readonly ComponentData[],
	values: DataValues,
): OtherCheck {
	const byBlock: ReadonlyMap<string, Settings> = new Map(
		components.map(({ uuid, component }) => [uuid, settingsOf(component)]),
	)
	const check = (doc: PMNode) => {
		const warnings: PageWarning[] = []
		doc.descendants((node, pos) => {
			const settings = byBlock.get(node.type.name)
			if (!settings) return
			for (const { message } of giveSettings(settings, node.attrs, values).faults)
				warnings.push({ rule: RULE, type: 'problem', message, blocks: [pos] })
		})
		return warnings
	}
	return { check, onChange: (again) => onDataChange(values, again) }
}

const NO_SETTINGS: Settings = {}
/** What's wrong with the settings written on an element of the code view, one of these components'. */
export function settingFaultsIn(
	components: readonly ComponentData[],
	values: DataValues,
): (element: Element) => readonly SettingFault[] {
	const byTag: ReadonlyMap<string, Settings> = new Map(
		components.map(({ alias, component }) => [alias, settingsOf(component)]),
	)
	return (element) => {
		const settings = byTag.get(element.localName) ?? NO_SETTINGS
		const written = Object.keys(settings).map((name) => [name, element.getAttribute(name)])
		return giveSettings(settings, Object.fromEntries(written), values).faults
	}
}
