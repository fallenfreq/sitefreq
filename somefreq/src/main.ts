// Somefreq's start: the platform with Somefreq's settings (site.ts), and Somefreq's own extras.
import { addKeybinding } from '@sitefreq/client'
import { startSite } from '@sitefreq/client/start'
import { toggleLilac } from './lilac'
import { site } from './site'

// The hidden Lilac theme, from anywhere in the app.
addKeybinding('Ctrl+Shift+K', toggleLilac)

startSite(site)
