// The test site's start: a site as one is commonly made, which the platform's browser checks run
// against (client/e2e).
import { createSiteApp } from '@sitefreq/client'
import TestSiteNav from './components/TestSiteNav.vue'

const app = createSiteApp({
	title: 'Test site',
	navigation: TestSiteNav,
	routes: [{ path: '/about', name: 'about', component: () => import('./views/AboutView.vue') }],
})

app.mount('#app')
