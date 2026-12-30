// Where a value of the site's saved data goes in components' settings on pages, checked as it's written on
// the Data page: in the browser, as only the site's own code says what a setting takes.
import type { ComponentData } from '#/config/editor/editorComponents'
import type { AppRouter } from '@sitefreq/api/appRouter'
import { asWritten } from '@sitefreq/shared/dataInText'
import type { inferRouterOutputs } from '@trpc/server'
import { giveSettings } from './giveSettings'
import { settingsOf } from './keptSettings'

type SettingUse = inferRouterOutputs<AppRouter>['adminSiteData']['settingUses'][number]

/** What an entry's value does that a setting using it can't take, in words. */
export function usesRefusing(
	uses: readonly SettingUse[],
	components: readonly ComponentData[],
	id: string,
	value: unknown,
): string[] {
	return uses.flatMap(({ path, component, setting, pages }) => {
		if (path.split('.')[0] !== id) return []
		const its = components.find(({ uuid }) => uuid === component)
		const takes = its && settingsOf(its.component)[setting]?.takes
		if (!takes) return []
		const { faults } = giveSettings(
			{ [setting]: { takes, isRequired: false } },
			{ [setting]: asWritten(path) },
			{ [id]: value },
		)
		return faults.map(({ message }) => `<${its.alias}> on ${pages} can't show this: ${message}`)
	})
}
