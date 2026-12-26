// The test site's start, which the platform's browser checks run against (client/e2e), with the
// settings the address names (settings.ts).
import { createSiteApp } from '@sitefreq/client'
import { addKeybindingsFromAddress, settingsFromAddress } from './settings'

const app = createSiteApp(settingsFromAddress())
addKeybindingsFromAddress()

app.mount('#app')
