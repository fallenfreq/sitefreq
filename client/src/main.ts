// Somefreq's start: the platform with Somefreq's settings, then Somefreq's own extras.
import SomefreqFooter from './components/SomefreqFooter.vue'
import SomefreqNav from './components/SomefreqNav.vue'
import { createSiteApp } from './createSiteApp'
import { addKeyCombo } from './plugins/globalKeyPlugin'
import { useDarkModeStore } from './stores/darkModeStore'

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

// Secret pink mode, from anywhere in the app.
const darkMode = useDarkModeStore()
addKeyCombo('Ctrl+Shift+K', darkMode.togglePinkMode)

app.mount('#app')
