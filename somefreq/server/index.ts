// Somefreq's server: the platform's, with Somefreq's settings (wrangler.toml names this file).
import { createSiteServer } from '@sitefreq/api/server'
import { somefreqCalls } from './calls.ts'

export default createSiteServer({ calls: somefreqCalls })
