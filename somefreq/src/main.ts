// Somefreq's start: the platform with Somefreq's settings, then Somefreq's own extras.
import { addKeybinding, createSiteApp } from '@sitefreq/client'
import SomefreqFooter from './components/SomefreqFooter.vue'
import SomefreqNav from './components/SomefreqNav.vue'
import { toggleLilac } from './lilac'

const app = createSiteApp({
	title: 'somefreq',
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
})

// The hidden Lilac theme, from anywhere in the app.
addKeybinding('Ctrl+Shift+K', toggleLilac)

app.mount('#app')
