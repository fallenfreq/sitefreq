// The test site's settings, by name. A check picks one with the address when a page first loads
// (`/?settings=empty`), as some cases need settings that can't all hold at once (T-158); without a
// name, the normal ones (site.ts).
import { addKeybinding, notify, type ComponentData, type SiteSettings } from '@sitefreq/client'
import IconNav from './components/IconNav.vue'
import OwnNav from './components/OwnNav.vue'
import TeamBox from './components/TeamBox.vue'
import TeamList from './components/TeamList.vue'
import TestNote from './components/TestNote.vue'
import { site } from './site'

/** A page component the platform refuses, which startup stops at before drawing anything. */
const refused = (uuid: ComponentData['uuid'], alias: string): SiteSettings => ({
	components: [{ uuid, alias, component: {}, content: 'block*' }],
})

const ownNav = (
	uuid: ComponentData['uuid'],
	alias: string,
	component: ComponentData['component'],
): ComponentData => ({ uuid, alias, component, content: '' })

const settingsByName = new Map<string, SiteSettings>([
	['normal', site],
	// A site that gives nothing: every default.
	['empty', {}],
	// Navs of the site's own, which a page frame holds: one draws the account links its own way, the
	// other is built on SiteNav, a link's icon a component of the site's.
	[
		'own-navs',
		{
			components: [
				ownNav('1c4e7a92-3b5d-4f60-8a71-5d2e9c0b6f38', 'own-nav', OwnNav),
				ownNav('92b0d5f7-6e1a-4c83-b4d9-7a3f1e8c2056', 'icon-nav', IconNav),
			],
		},
	],
	// Page components of the site's own, with settings: a choice, and a list each needs.
	[
		'own-component',
		{
			components: [
				{
					uuid: '3d8f2b6a-7c1e-4f5a-9b2d-8e6c4a1f0b73',
					alias: 'test-note',
					component: TestNote,
					content: 'block*',
				},
				{
					uuid: '7a4c9e15-2d8b-4b36-8f07-c1e5a3d96b42',
					alias: 'team-list',
					component: TeamList,
					content: '',
				},
				{
					uuid: 'c83f5b20-6e9d-4a71-b254-9d0e7f1a8c36',
					alias: 'team-box',
					component: TeamBox,
					content: 'block*',
				},
			],
		},
	],
	// Keybindings of the site's own (addKeybindingsFromAddress).
	['keybindings', {}],
	['repeated-keys', {}],
	// Routes the platform refuses, which stop startup: a page under the platform's collections, one
	// under an address the server answers itself, and a page named as the platform's admin route is.
	[
		'clashing-path',
		{ routes: [{ path: '/c/news', component: () => import('./views/CodePageView.vue') }] },
	],
	[
		'server-word',
		{ routes: [{ path: '/auth/help', component: () => import('./views/CodePageView.vue') }] },
	],
	[
		'clashing-name',
		{
			routes: [
				{
					path: '/old/page',
					name: 'admin',
					component: () => import('./views/CodePageView.vue'),
				},
			],
		},
	],
	// Page components the platform refuses: the platform's Stack's ID, the platform's Card's tag, a
	// tag without a hyphen, and an ID that isn't a UUID.
	['repeated-id', refused('535f350e-b2d6-4675-a371-cb582fee557c', 'site-stack')],
	['repeated-tag', refused('c2b7e4a1-5d3f-4e8a-9b6c-0f1a2d3e4b5c', 'layout-card')],
	['tag-without-hyphen', refused('6a9d3c2e-1b4f-4a7e-8c5d-2e3f4a5b6c7d', 'note')],
	['not-a-uuid', refused('not-a-uuid-at-all', 'site-note')],
])

const nameInAddress = () => new URLSearchParams(location.search).get('settings') ?? 'normal'

/** The settings the address names. A name that isn't one stops startup, so a mistyped check fails
 * rather than running on the normal settings. */
export function settingsFromAddress(): SiteSettings {
	const name = nameInAddress()
	const settings = settingsByName.get(name)
	if (!settings) {
		const known = [...settingsByName.keys()].join(', ')
		throw new Error(`The test site has no settings named "${name}" (known: ${known})`)
	}
	return settings
}

/** The keybindings the address names, added once the app is made, as a site adds its own. */
export function addKeybindingsFromAddress(): void {
	const says = (message: string) => () => void notify({ message })
	const name = nameInAddress()
	if (name === 'keybindings') {
		// Over the platform's Save, with Ctrl only, and its Bullet list, on a Mac and elsewhere.
		addKeybinding('Ctrl+S', says('Printed'))
		addKeybinding('Ctrl+Shift+8', says('Starred'))
		addKeybinding('Cmd+Shift+8', says('Starred'))
	}
	if (name === 'repeated-keys') {
		addKeybinding('Ctrl+Shift+K', says('First'))
		addKeybinding('Shift+Ctrl+K', says('Second'))
	}
}
