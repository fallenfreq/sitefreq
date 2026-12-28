// Somefreq's settings for the platform (docs/sites.md, "Its settings"): only what the site is, with
// nothing started, so its pages can be drawn wherever the platform draws them.
import type { SiteSettings } from '@sitefreq/client'
import SomefreqFooter from './components/SomefreqFooter.vue'
import SomefreqNav from './components/SomefreqNav.vue'
import { siteTitle } from './siteTitle'

export const site: SiteSettings = {
	title: siteTitle,
	navigation: SomefreqNav,
	footer: SomefreqFooter,
	routes: [
		{
			path: '/contact',
			name: 'contact',
			component: () => import('./views/ContactView.vue'),
		},
		// Earlier portfolio addresses go to the collections that hold that work.
		{ path: '/portfolio/branding', redirect: '/c/branding' },
		{ path: '/portfolio/web-design', redirect: '/c/software-development' },
		{
			// The demo content built into the app, so it's the same locally and live and reads
			// nothing from the database.
			path: '/demo/editor',
			redirect: { name: 'editor', query: { seed: 'true' } },
		},
		{
			path: '/demo/map',
			name: 'map',
			meta: { signIn: true },
			component: () => import('./views/demo/GoogleMap.vue'),
		},
	],
}
