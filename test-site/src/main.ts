// The test site's start, which the platform's browser checks run against (client/e2e), with the
// settings the address names (settings.ts).
import { createSiteApp } from '@sitefreq/client'
import { settingsFromAddress } from './settings'

const app = createSiteApp(settingsFromAddress())

app.mount('#app')
