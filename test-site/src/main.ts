// The test site's start, which the platform's browser checks run against (client/e2e), with the
// settings the address names (settings.ts).
import { startSite } from '@sitefreq/client/start'
import { addKeybindingsFromAddress, settingsFromAddress } from './settings'

addKeybindingsFromAddress()
startSite(settingsFromAddress())
