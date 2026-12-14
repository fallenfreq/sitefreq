// The test site's settings, by name. A check picks one with the address when a page first loads
// (`/?settings=empty`), as some cases need settings that can't all hold at once (T-158); without a
// name, the normal ones.
import type { SiteSettings } from '@sitefreq/client'
import TestSiteNav from './components/TestSiteNav.vue'

const settingsByName = new Map<string, SiteSettings>([
	// A site as one is commonly made: a nav of its own and a page.
	[
		'normal',
		{
			title: 'Test site',
			navigation: TestSiteNav,
			routes: [
				{ path: '/about', name: 'about', component: () => import('./views/AboutView.vue') },
			],
		},
	],
	// A site that gives nothing: every default.
	['empty', {}],
])

/** The settings the address names. A name that isn't one stops startup, so a mistyped check fails
 * rather than running on the normal settings. */
export function settingsFromAddress(): SiteSettings {
	const name = new URLSearchParams(location.search).get('settings') ?? 'normal'
	const settings = settingsByName.get(name)
	if (!settings) {
		const known = [...settingsByName.keys()].join(', ')
		throw new Error(`The test site has no settings named "${name}" (known: ${known})`)
	}
	return settings
}
