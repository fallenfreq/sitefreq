// The test site's settings for the platform (docs/sites.md, "Its settings"), as a site is commonly
// made: a nav of its own, a page and a page component. Only what the site is, with nothing started. A
// check can start it with others instead (settings.ts).
import type { SiteSettings } from '@sitefreq/client'
import TestCollections from './components/TestCollections.vue'
import TestSiteNav from './components/TestSiteNav.vue'
import { siteTitle } from './siteTitle'

export const site: SiteSettings = {
	title: siteTitle,
	navigation: TestSiteNav,
	routes: [
		{
			path: '/examples/code-page',
			name: 'code-page',
			component: () => import('./views/CodePageView.vue'),
		},
		// An old address, sent on: a code page of one segment, which wins over a made page there.
		{ path: '/about', redirect: '/examples/code-page' },
	],
	components: [
		{
			uuid: '0b6f3c1e-8d2a-4e7f-9a5c-3d1e2f4a6b8c',
			alias: 'test-collections',
			component: TestCollections,
			props: {},
			content: 'block*',
		},
	],
}
